import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useBooks} from '../../context/BookContext';
import {useCharacters} from '../../context/CharacterContext';
import {useContentLayout} from '../../hooks/useContentLayout';
import {Character} from '../../types/army';
import type {MesbgCombatProfile} from '../../types/mesbgProfile';
import {isCommonSpecialRule} from '../../constants/commonSpecialRules';
import {isCommonWargear} from '../../constants/commonWargear';
import {getMissileWeaponStats} from '../../constants/missileWeapons';
import {ARMY_GUIDE_IDS} from '../../utils/characterBookLookup';
import {findMesbgProfileByName} from '../../utils/mesbgProfiles';
import type {RulebookEntryKind} from '../../utils/rulebookLookup';
import {CompactStatCounter} from './CompactStatCounter';

const BOOK_MENU_WIDTH = 184;
/** pt below the ? control (phone needs a touch more clearance). */
const BOOK_MENU_OFFSET_Y = {tablet: -6, phone: 19} as const;
/** Same footprint as ↑ + gap + ↓ + gap + × so the book `i` does not shift on flip. */
const ACTION_SQUARE = 32;
/** Match phone army-tracker chip gap so i↑↓× and −+EDIT share total width. */
const ACTION_GAP = 6;
const RULES_ACTION_WIDTH = ACTION_SQUARE * 3 + ACTION_GAP * 2;

const SHORT_GUIDE_LABEL: Record<string, string> = {
  'armies-lotr': 'Lord of the Rings',
  'armies-hobbit': 'The Hobbit',
  'armies-middle-earth': 'Middle-earth',
};

/** Synthetic tag: every hero can call Universal Heroic Actions (Move/Shoot/Combat). */
const UNIVERSAL_HEROIC_TAG = 'Universal';

const COMBAT_STATS: {
  key: keyof MesbgCombatProfile | 'wounds';
  label: string;
}[] = [
  {key: 'move', label: 'Mv'},
  {key: 'fight', label: 'Fv'},
  {key: 'shoot', label: 'Sv'},
  {key: 'strength', label: 'S'},
  {key: 'defence', label: 'D'},
  {key: 'attacks', label: 'A'},
  {key: 'wounds', label: 'W'},
  {key: 'courage', label: 'C'},
  {key: 'intelligence', label: 'I'},
];

interface CharacterCardProps {
  character: Character;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  flipped?: boolean;
  onToggleFlipped?: () => void;
  /** Drop outer horizontal margins when parent lays out a grid. */
  flush?: boolean;
  /** Tablet grid: ellipsize after two lines (phone leaves name uncapped). */
  clampName?: boolean;
}

function formatCombatValue(value: number | null): string {
  return value == null ? '–' : String(value);
}

export const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  flipped = false,
  onToggleFlipped,
  flush = false,
  clampName = false,
}) => {
  const theme = useTheme();
  const {incrementCharacterStat, decrementCharacterStat, deleteCharacter} =
    useCharacters();
  const {
    canOpenCharacter,
    hasBookLookupMiss,
    getCachedRef,
    openCharacterBook,
    openCharacterBookWithBookHint,
    ensureCharacterBookLookup,
    officialCatalog,
    isBookImported,
    openRulebookEntry,
    openRulebookSection,
    imported,
    epubViewer,
  } = useBooks();
  const showBook = canOpenCharacter(character.name);
  const bookMiss = hasBookLookupMiss(character.name);
  const showBookControl = showBook || bookMiss;
  const cachedRef = getCachedRef(character.name);
  // Only explicit soft confidence shows `?`. User SET → confidence high → `i`,
  // even when the underlying algo score is still low. Failed hint → red `!`.
  const isSoft = cachedRef?.confidence === 'soft';
  const [bookMenuOpen, setBookMenuOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [missileSheet, setMissileSheet] = useState<{
    name: string;
    range: string;
    strength: number;
  } | null>(null);
  /** Front CompactStatCounter row height — applied to the flip face so size stays put. */
  const [frontStatsHeight, setFrontStatsHeight] = useState<number | undefined>();
  const [menuAnchor, setMenuAnchor] = useState<{
    left: number;
    top: number;
  } | null>(null);
  /** Reopen RULES after the book viewer (EPUB/PDF) closes. */
  const resumeRulesAfterViewer = useRef<'epub' | 'pdf' | null>(null);
  const softBtnRef = useRef<View>(null);
  const {width: windowWidth, height: windowHeight} = useWindowDimensions();
  const {isTablet} = useContentLayout();
  const bookMenuOffsetY = BOOK_MENU_OFFSET_Y[isTablet ? 'tablet' : 'phone'];

  const profile = useMemo(
    () => findMesbgProfileByName(character.name),
    [character.name],
  );
  const isHero = profile?.role === 'hero';
  const heroicActionTags = useMemo(() => {
    const listed = profile?.heroicActions ?? [];
    if (!isHero) {
      return listed;
    }
    return [UNIVERSAL_HEROIC_TAG, ...listed];
  }, [isHero, profile?.heroicActions]);
  const magicalPowerTags = useMemo(
    () => (profile?.magicalPowers ?? []).map(p => p.name),
    [profile?.magicalPowers],
  );
  const hasRules =
    !!profile &&
    (isHero ||
      (profile.specialRules?.length ?? 0) > 0 ||
      (profile.heroicActions?.length ?? 0) > 0 ||
      magicalPowerTags.length > 0 ||
      (profile.wargear?.length ?? 0) > 0);

  // Resolve / retry book page when the card appears (covers sticky misses +
  // characters added without tapping an autocomplete row).
  useEffect(() => {
    ensureCharacterBookLookup(character.name).catch(() => undefined);
  }, [character.name, ensureCharacterBookLookup]);

  const Action = ({
    label,
    onPress,
    disabled,
    danger,
    width,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    danger?: boolean;
    width?: number;
  }) => (
    <Pressable
      onPress={e => {
        e.stopPropagation?.();
        onPress();
      }}
      disabled={disabled}
      style={({pressed}) => [
        styles.action,
        width != null && {width, paddingHorizontal: 0},
        {
          borderColor: danger ? NOTHING_RED : theme.colors.outline,
          opacity: disabled ? 0.3 : pressed ? 0.65 : 1,
        },
      ]}>
      <Text
        style={[
          styles.actionLabel,
          {color: danger ? NOTHING_RED : theme.colors.onSurface},
        ]}>
        {label}
      </Text>
    </Pressable>
  );

  const guideChoices = ARMY_GUIDE_IDS.filter(id => isBookImported(id)).map(
    id => {
      const entry = officialCatalog.find(b => b.id === id);
      return {
        id,
        title: SHORT_GUIDE_LABEL[id] ?? entry?.title ?? id,
      };
    },
  );

  const openBookMenu = () => {
    softBtnRef.current?.measureInWindow((x, y, w, h) => {
      // Sit directly under the ?, hanging left from its right edge.
      const top = Math.min(
        y + h + bookMenuOffsetY,
        Math.max(8, windowHeight - 240),
      );
      const left = Math.min(
        Math.max(8, x + w - BOOK_MENU_WIDTH),
        windowWidth - BOOK_MENU_WIDTH - 8,
      );
      setMenuAnchor({left, top});
      setBookMenuOpen(true);
    });
  };

  const closeBookMenu = () => {
    setBookMenuOpen(false);
    setMenuAnchor(null);
  };

  const onSoftPick = (bookId: string | null) => {
    closeBookMenu();
    openCharacterBookWithBookHint(character.name, bookId).catch(err =>
      console.warn('Open soft book failed', err),
    );
  };

  const closeRules = () => {
    resumeRulesAfterViewer.current = null;
    setRulesOpen(false);
  };
  const rulebookImported = isBookImported('rulebook');

  const beginRulesBookOpen = () => {
    const path = imported.rulebook ?? '';
    const format: 'epub' | 'pdf' = path.toLowerCase().endsWith('.epub')
      ? 'epub'
      : 'pdf';
    // Hide keyword sheet so the book viewer is fully visible.
    setRulesOpen(false);
    resumeRulesAfterViewer.current = format;
    return format;
  };

  const openRulebookFromRules = async (
    item: string,
    kind: RulebookEntryKind,
  ) => {
    beginRulesBookOpen();
    try {
      await openRulebookEntry(item, kind);
    } catch (err) {
      resumeRulesAfterViewer.current = null;
      setRulesOpen(true);
      console.warn('Open rulebook entry failed', err);
    }
  };

  const openUniversalHeroicsFromRules = async () => {
    beginRulesBookOpen();
    try {
      await openRulebookSection('universal-heroic-actions');
    } catch (err) {
      resumeRulesAfterViewer.current = null;
      setRulesOpen(true);
      console.warn('Open universal heroics failed', err);
    }
  };

  // EPUB viewer closed → bring RULES keywords back.
  useEffect(() => {
    if (resumeRulesAfterViewer.current !== 'epub') {
      return;
    }
    if (!epubViewer) {
      resumeRulesAfterViewer.current = null;
      setRulesOpen(true);
    }
  }, [epubViewer]);

  // PDF activity finished → app active again → bring RULES keywords back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active' || resumeRulesAfterViewer.current !== 'pdf') {
        return;
      }
      resumeRulesAfterViewer.current = null;
      setRulesOpen(true);
    });
    return () => sub.remove();
  }, []);

  const openCharacterSheetFromRules = async () => {
    const ref = getCachedRef(character.name);
    if (!ref) {
      return;
    }
    const path = imported[ref.bookId] ?? '';
    const format: 'epub' | 'pdf' = path.toLowerCase().endsWith('.epub')
      ? 'epub'
      : 'pdf';
    setRulesOpen(false);
    resumeRulesAfterViewer.current = format;
    try {
      await openCharacterBook(character.name);
    } catch (err) {
      resumeRulesAfterViewer.current = null;
      setRulesOpen(true);
      console.warn('Open character sheet from rules failed', err);
    }
  };

  const onRuleItemPress = (
    item: string,
    kind: RulebookEntryKind | 'missile',
  ) => {
    if (kind === 'missile') {
      const stats = getMissileWeaponStats(item);
      if (stats) {
        setMissileSheet({name: item, ...stats});
        return;
      }
      // Named relics / companions / unique kit → army-guide profile page.
      if (!isCommonWargear(item)) {
        if (!showBook) {
          return;
        }
        openCharacterSheetFromRules().catch(() => undefined);
        return;
      }
      if (!rulebookImported) {
        return;
      }
      openRulebookFromRules(item, 'wargear').catch(() => undefined);
      return;
    }
    if (kind === 'special-rule' && !isCommonSpecialRule(item)) {
      // Character-unique rule text lives on the army-guide profile page.
      if (!showBook) {
        return;
      }
      openCharacterSheetFromRules().catch(() => undefined);
      return;
    }
    if (!rulebookImported) {
      return;
    }
    if (kind === 'heroic-action' && item === UNIVERSAL_HEROIC_TAG) {
      openUniversalHeroicsFromRules().catch(() => undefined);
      return;
    }
    openRulebookFromRules(item, kind).catch(() => undefined);
  };

  const renderRulesSection = (
    title: string,
    items: string[],
    kind: RulebookEntryKind | 'missile',
  ) => {
    if (items.length === 0) {
      return null;
    }
    return (
      <View style={styles.rulesSection}>
        <Text
          style={[styles.rulesSectionTitle, {color: theme.colors.onSurface}]}>
          {title}
        </Text>
        <View style={styles.rulesTagRow}>
          {items.map((item, index) => {
            const missile =
              kind === 'missile' ? getMissileWeaponStats(item) : null;
            const uniqueSpecial =
              kind === 'special-rule' && !isCommonSpecialRule(item);
            const uniqueWargear =
              kind === 'missile' &&
              missile == null &&
              !isCommonWargear(item);
            const tappable =
              uniqueSpecial || uniqueWargear
                ? showBook
                : missile != null || rulebookImported;
            const label = missile
              ? `${item}  ·  ${missile.range} / S${missile.strength}`
              : item;
            return (
              <Pressable
                key={`${title}-${index}`}
                disabled={!tappable}
                onPress={() => onRuleItemPress(item, kind)}
                style={({pressed}) => [
                  styles.rulesTag,
                  {
                    borderColor: theme.colors.outline,
                    backgroundColor: tappable
                      ? theme.colors.surfaceVariant
                      : theme.colors.surface,
                    opacity: !tappable ? 0.55 : pressed ? 0.7 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.rulesTagLabel,
                    {
                      color: tappable
                        ? theme.colors.onSurface
                        : theme.colors.onSurfaceVariant,
                    },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, flush && styles.containerFlush]}>
      <Pressable
        onPress={onToggleFlipped}
        style={({pressed}) => [
          styles.card,
          {
            borderColor: theme.colors.outline,
            backgroundColor: theme.colors.surface,
          },
          pressed && {opacity: 0.85},
        ]}>
        <View style={styles.cardContent}>
          <View style={styles.header}>
            <View style={clampName ? styles.nameSlotClamped : styles.nameSlot}>
              <Text
                style={[
                  styles.name,
                  clampName && styles.nameClamped,
                  {color: theme.colors.onSurface},
                ]}
                numberOfLines={clampName ? 2 : undefined}
                ellipsizeMode={clampName ? 'tail' : undefined}
                accessibilityLabel={character.name}>
                {character.name}
              </Text>
            </View>
            <View style={styles.actions}>
              {flipped && profile?.points != null ? (
                <Text
                  style={[
                    styles.pointsLabel,
                    {color: theme.colors.onSurfaceVariant},
                  ]}
                  numberOfLines={1}>
                  {profile.points}pts
                </Text>
              ) : null}
              {showBookControl ? (
                <Pressable
                  ref={softBtnRef}
                  collapsable={false}
                  accessibilityRole="button"
                  accessibilityLabel={
                    bookMiss
                      ? 'Retry character profile book'
                      : isSoft
                        ? 'Guess character profile book'
                        : 'Open character profile'
                  }
                  onPress={e => {
                    e.stopPropagation?.();
                    if (bookMiss || isSoft) {
                      openBookMenu();
                      return;
                    }
                    openCharacterBook(character.name).catch(err =>
                      console.warn('Open book failed', err),
                    );
                  }}
                  style={({pressed}) => [
                    styles.action,
                    styles.infoBtn,
                    {
                      borderColor: bookMiss
                        ? NOTHING_RED
                        : theme.colors.outline,
                      opacity: pressed ? 0.65 : 1,
                    },
                  ]}>
                  {bookMiss ? (
                    <Text
                      style={[styles.softGlyph, {color: NOTHING_RED}]}>
                      !
                    </Text>
                  ) : isSoft ? (
                    <Text
                      style={[
                        styles.softGlyph,
                        {color: theme.colors.onSurface},
                      ]}>
                      ?
                    </Text>
                  ) : (
                    /* Serif lowercase i: tittle, left top lip, stem, bilateral foot */
                    <View style={styles.infoGlyph}>
                      <View
                        style={[
                          styles.infoDot,
                          {backgroundColor: theme.colors.onSurface},
                        ]}
                      />
                      <View style={styles.infoBody}>
                        <View
                          style={[
                            styles.infoTopLip,
                            {backgroundColor: theme.colors.onSurface},
                          ]}
                        />
                        <View
                          style={[
                            styles.infoStem,
                            {backgroundColor: theme.colors.onSurface},
                          ]}
                        />
                        <View
                          style={[
                            styles.infoFoot,
                            {backgroundColor: theme.colors.onSurface},
                          ]}
                        />
                      </View>
                    </View>
                  )}
                </Pressable>
              ) : null}
              {flipped && hasRules ? (
                <Action
                  label="RULES"
                  width={RULES_ACTION_WIDTH}
                  onPress={() => setRulesOpen(true)}
                />
              ) : null}
              {!flipped ? (
                <>
                  <Action
                    label="↑"
                    width={ACTION_SQUARE}
                    onPress={() => onMoveUp?.()}
                    disabled={isFirst}
                  />
                  <Action
                    label="↓"
                    width={ACTION_SQUARE}
                    onPress={() => onMoveDown?.()}
                    disabled={isLast}
                  />
                  <Pressable
                    onPress={e => {
                      e.stopPropagation?.();
                      deleteCharacter(character.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Delete character"
                    style={({pressed}) => [
                      styles.action,
                      styles.infoBtn,
                      {
                        borderColor: NOTHING_RED,
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}>
                    <Text style={[styles.deleteGlyph, {color: NOTHING_RED}]}>
                      ×
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>

          {flipped ? (
            <View
              style={[
                styles.statsContainer,
                frontStatsHeight != null && {height: frontStatsHeight},
              ]}>
              {profile ? (
                COMBAT_STATS.map(stat => (
                  <View key={stat.key} style={styles.combatStat}>
                    <View
                      style={[
                        styles.combatStatBlock,
                        {
                          borderColor: theme.colors.outline,
                          backgroundColor: theme.colors.surface,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.combatValue,
                          {color: theme.colors.onSurface},
                        ]}>
                        {formatCombatValue(
                          stat.key === 'wounds'
                            ? profile.wounds
                            : profile.profile[stat.key],
                        )}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.combatLabel,
                        {color: theme.colors.onSurface},
                      ]}>
                      {stat.label}
                    </Text>
                  </View>
                ))
              ) : (
                <Text
                  style={[
                    styles.noProfile,
                    {color: theme.colors.onSurfaceVariant},
                  ]}>
                  No profile data
                </Text>
              )}
            </View>
          ) : (
            <View
              style={styles.statsContainer}
              onLayout={e => {
                const h = Math.round(e.nativeEvent.layout.height);
                if (h > 0 && h !== frontStatsHeight) {
                  setFrontStatsHeight(h);
                }
              }}>
              <CompactStatCounter
                label="Wounds"
                value={character.wounds}
                maxValue={character.maxWounds}
                accentWhenZero
                onIncrement={() =>
                  incrementCharacterStat(character.id, 'wounds', 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, 'wounds', 1)
                }
              />
              <CompactStatCounter
                label="Might"
                value={character.might}
                maxValue={character.maxMight}
                onIncrement={() =>
                  incrementCharacterStat(character.id, 'might', 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, 'might', 1)
                }
              />
              <CompactStatCounter
                label="Will"
                value={character.will}
                maxValue={character.maxWill}
                onIncrement={() =>
                  incrementCharacterStat(character.id, 'will', 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, 'will', 1)
                }
              />
              <CompactStatCounter
                label="Fate"
                value={character.fate}
                maxValue={character.maxFate}
                onIncrement={() =>
                  incrementCharacterStat(character.id, 'fate', 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, 'fate', 1)
                }
              />
            </View>
          )}
        </View>
      </Pressable>

      <Modal
        visible={bookMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={closeBookMenu}>
        <View style={styles.menuRoot} pointerEvents="box-none">
          <Pressable
            style={styles.menuDismiss}
            onPress={closeBookMenu}
            accessibilityLabel="Dismiss book menu"
          />
          {menuAnchor ? (
            <View
              style={[
                styles.menuPanel,
                {
                  top: menuAnchor.top,
                  left: menuAnchor.left,
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outline,
                },
              ]}>
              <View style={styles.menuHeader}>
                <View
                  style={[styles.menuDot, {backgroundColor: NOTHING_RED}]}
                />
                <Text
                  style={[styles.menuTitle, {color: theme.colors.onSurface}]}>
                  BOOK
                </Text>
              </View>
              {guideChoices.map((g, i) => (
                <Pressable
                  key={g.id}
                  onPress={() => onSoftPick(g.id)}
                  style={({pressed}) => [
                    styles.menuRow,
                    i > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.colors.outlineVariant,
                    },
                    pressed && {
                      backgroundColor: theme.colors.surfaceVariant,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.menuRowLabel,
                      {color: theme.colors.onSurface},
                    ]}
                    numberOfLines={1}>
                    {g.title}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => onSoftPick(null)}
                style={({pressed}) => [
                  styles.menuRow,
                  {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.colors.outlineVariant,
                  },
                  pressed && {
                    backgroundColor: theme.colors.surfaceVariant,
                  },
                ]}>
                <Text
                  style={[
                    styles.menuRowLabel,
                    {color: theme.colors.onSurface},
                  ]}>
                  Not sure
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={rulesOpen}
        transparent
        animationType="fade"
        onRequestClose={closeRules}>
        <View style={styles.rulesRoot}>
          <Pressable
            style={styles.rulesScrim}
            onPress={closeRules}
            accessibilityLabel="Dismiss rules"
          />
          <View
            style={[
              styles.rulesPanel,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outline,
              },
            ]}>
            <View style={styles.rulesHeader}>
              <View style={styles.rulesHeaderLeft}>
                <View
                  style={[styles.menuDot, {backgroundColor: NOTHING_RED}]}
                />
                <Text
                  style={[styles.menuTitle, {color: theme.colors.onSurface}]}>
                  RULES
                </Text>
              </View>
              <Pressable
                onPress={closeRules}
                style={({pressed}) => [
                  styles.action,
                  {
                    borderColor: theme.colors.outline,
                    opacity: pressed ? 0.65 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.actionLabel,
                    {color: theme.colors.onSurface},
                  ]}>
                  CLOSE
                </Text>
              </Pressable>
            </View>
            <ScrollView
              style={styles.rulesScroll}
              contentContainerStyle={styles.rulesScrollContent}
              showsVerticalScrollIndicator={false}>
              {renderRulesSection(
                'SPECIAL RULES',
                profile?.specialRules ?? [],
                'special-rule',
              )}
              {renderRulesSection(
                'HEROIC ACTIONS',
                heroicActionTags,
                'heroic-action',
              )}
              {renderRulesSection(
                'MAGICAL POWERS',
                magicalPowerTags,
                'magical-power',
              )}
              {renderRulesSection(
                'WARGEAR',
                profile?.wargear ?? [],
                'missile',
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={missileSheet != null}
        transparent
        animationType="fade"
        onRequestClose={() => setMissileSheet(null)}>
        <View style={styles.rulesRoot}>
          <Pressable
            style={styles.rulesScrim}
            onPress={() => setMissileSheet(null)}
            accessibilityLabel="Dismiss missile stats"
          />
          <View
            style={[
              styles.missilePanel,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outline,
              },
            ]}>
            <View style={styles.rulesHeader}>
              <View style={styles.rulesHeaderLeft}>
                <View
                  style={[styles.menuDot, {backgroundColor: NOTHING_RED}]}
                />
                <Text
                  style={[styles.menuTitle, {color: theme.colors.onSurface}]}
                  numberOfLines={1}>
                  {(missileSheet?.name ?? 'WEAPON').toUpperCase()}
                </Text>
              </View>
              <Pressable
                onPress={() => setMissileSheet(null)}
                style={({pressed}) => [
                  styles.action,
                  {
                    borderColor: theme.colors.outline,
                    opacity: pressed ? 0.65 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.actionLabel,
                    {color: theme.colors.onSurface},
                  ]}>
                  CLOSE
                </Text>
              </Pressable>
            </View>
            <View style={styles.missileStats}>
              <View style={styles.missileStat}>
                <Text
                  style={[
                    styles.missileValue,
                    {color: theme.colors.onSurface},
                  ]}>
                  {missileSheet?.range}
                </Text>
                <Text
                  style={[
                    styles.missileLabel,
                    {color: theme.colors.onSurfaceVariant},
                  ]}>
                  RANGE
                </Text>
              </View>
              <View style={styles.missileStat}>
                <Text
                  style={[
                    styles.missileValue,
                    {color: theme.colors.onSurface},
                  ]}>
                  {missileSheet?.strength}
                </Text>
                <Text
                  style={[
                    styles.missileLabel,
                    {color: theme.colors.onSurfaceVariant},
                  ]}>
                  STRENGTH
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 6,
  },
  containerFlush: {
    marginHorizontal: 0,
    marginVertical: 0,
    width: '100%',
  },
  card: {
    borderWidth: 1,
  },
  cardContent: {
    paddingVertical: 12,
    // Match phone army-tracker panel inset (phonePanel.padding = 14).
    paddingHorizontal: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  nameSlot: {
    flex: 1,
  },
  // Tablet: pack up to 2 lines into ~one normal title height (room for descenders).
  nameSlotClamped: {
    flex: 1,
    height: 26,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  nameClamped: {
    fontSize: 11,
    // Must clear fontSize or g/y/p get clipped on Android.
    lineHeight: 13,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  actions: {
    flexDirection: 'row',
    gap: ACTION_GAP,
    alignItems: 'center',
  },
  action: {
    borderWidth: 1,
    paddingHorizontal: 8,
    minWidth: ACTION_SQUARE,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  // Same box as ↑/↓ (32×30); smaller serif i.
  infoBtn: {
    width: ACTION_SQUARE,
    paddingHorizontal: 0,
  },
  infoGlyph: {
    alignItems: 'center',
    height: 11,
    width: 6,
  },
  infoDot: {
    width: 2,
    height: 2,
    marginBottom: 1,
  },
  infoBody: {
    width: 6,
    height: 8,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  infoTopLip: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 3.5,
    height: 1.25,
  },
  infoStem: {
    width: 1.25,
    height: 8,
  },
  infoFoot: {
    position: 'absolute',
    bottom: 0,
    width: 6,
    height: 1.25,
  },
  softGlyph: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
    includeFontPadding: false,
  },
  deleteGlyph: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
    includeFontPadding: false,
  },

  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 4,
  },
  combatStat: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
    height: '100%',
  },
  combatStatBlock: {
    width: '100%',
    flex: 1,
    marginVertical: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  combatValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  combatLabel: {
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.6,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  noProfile: {
    flex: 1,
    textAlign: 'center',
    alignSelf: 'center',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  pointsLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 2,
  },

  menuRoot: {
    flex: 1,
  },
  menuDismiss: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  menuPanel: {
    position: 'absolute',
    width: BOOK_MENU_WIDTH,
    borderWidth: 1,
    // Flat Nothing panel — no shadow stack, no nested boxes.
    paddingTop: 10,
    paddingBottom: 4,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  menuDot: {
    width: 5,
    height: 5,
  },
  menuTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  menuRow: {
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  menuRowLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  rulesRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  rulesScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  rulesPanel: {
    borderWidth: 1,
    maxHeight: '70%',
    paddingTop: 12,
    paddingBottom: 8,
    zIndex: 1,
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
  },
  rulesHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rulesScroll: {
    maxHeight: 420,
  },
  rulesScrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 14,
  },
  rulesSection: {
    gap: 8,
  },
  rulesSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  rulesTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rulesTag: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rulesTagLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  missilePanel: {
    borderWidth: 1,
    paddingTop: 12,
    paddingBottom: 16,
    zIndex: 1,
  },
  missileStats: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 12,
  },
  missileStat: {
    alignItems: 'center',
    gap: 6,
    minWidth: 96,
  },
  missileValue: {
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  missileLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
});
