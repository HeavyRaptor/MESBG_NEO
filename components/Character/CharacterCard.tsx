import React, {useEffect, useRef, useState} from 'react';
import {
  Modal,
  Pressable,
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
import {ARMY_GUIDE_IDS} from '../../utils/characterBookLookup';
import {CompactStatCounter} from './CompactStatCounter';

const BOOK_MENU_WIDTH = 184;
/** pt below the ? control (phone needs a touch more clearance). */
const BOOK_MENU_OFFSET_Y = {tablet: -6, phone: 19} as const;

const SHORT_GUIDE_LABEL: Record<string, string> = {
  'armies-lotr': 'Lord of the Rings',
  'armies-hobbit': 'The Hobbit',
  'armies-middle-earth': 'Middle-earth',
};

interface CharacterCardProps {
  character: Character;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Drop outer horizontal margins when parent lays out a grid. */
  flush?: boolean;
  /** Tablet grid: ellipsize after two lines (phone leaves name uncapped). */
  clampName?: boolean;
}

export const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  collapsed = false,
  onToggleCollapsed,
  flush = false,
  clampName = false,
}) => {
  const theme = useTheme();
  const {incrementCharacterStat, decrementCharacterStat, deleteCharacter} =
    useCharacters();
  const {
    canOpenCharacter,
    getCachedRef,
    openCharacterBook,
    openCharacterBookWithBookHint,
    ensureCharacterBookLookup,
    officialCatalog,
    isBookImported,
  } = useBooks();
  const showBook = canOpenCharacter(character.name);
  const cachedRef = getCachedRef(character.name);
  // Only explicit soft confidence shows `?`. User SET → confidence high → `i`,
  // even when the underlying algo score is still low.
  const isSoft = cachedRef?.confidence === 'soft';
  const [bookMenuOpen, setBookMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const softBtnRef = useRef<View>(null);
  const {width: windowWidth, height: windowHeight} = useWindowDimensions();
  const {isTablet} = useContentLayout();
  const bookMenuOffsetY = BOOK_MENU_OFFSET_Y[isTablet ? 'tablet' : 'phone'];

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
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    danger?: boolean;
  }) => (
    <Pressable
      onPress={e => {
        e.stopPropagation?.();
        onPress();
      }}
      disabled={disabled}
      style={({pressed}) => [
        styles.action,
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

  return (
    <View style={[styles.container, flush && styles.containerFlush]}>
      <Pressable
        onPress={onToggleCollapsed}
        style={({pressed}) => [
          styles.card,
          {
            borderColor: theme.colors.outline,
            backgroundColor: theme.colors.surface,
          },
          pressed && {opacity: 0.85},
        ]}>
        <View
          style={
            collapsed ? styles.cardContentCollapsed : styles.cardContent
          }>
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
            {!collapsed && (
              <View style={styles.actions}>
                {showBook ? (
                  <Pressable
                    ref={softBtnRef}
                    collapsable={false}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isSoft
                        ? 'Guess character profile book'
                        : 'Open character profile'
                    }
                    onPress={e => {
                      e.stopPropagation?.();
                      if (isSoft) {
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
                        borderColor: theme.colors.outline,
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}>
                    {isSoft ? (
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
                <Action label="↑" onPress={() => onMoveUp?.()} disabled={isFirst} />
                <Action
                  label="↓"
                  onPress={() => onMoveDown?.()}
                  disabled={isLast}
                />
                <Action
                  label="DEL"
                  onPress={() => deleteCharacter(character.id)}
                  danger
                />
              </View>
            )}
          </View>

          {!collapsed && (
            <View style={styles.statsContainer}>
              <CompactStatCounter
                label="Wounds"
                value={character.wounds}
                maxValue={character.maxWounds}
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
    paddingHorizontal: 12,
  },
  cardContentCollapsed: {
    paddingVertical: 14,
    paddingHorizontal: 12,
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
    gap: 4,
    alignItems: 'center',
  },
  action: {
    borderWidth: 1,
    paddingHorizontal: 8,
    minWidth: 32,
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
    width: 32,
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

  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 4,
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
});
