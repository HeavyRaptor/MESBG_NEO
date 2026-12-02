import React, {useEffect} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useBooks} from '../../context/BookContext';
import {useCharacters} from '../../context/CharacterContext';
import {Character} from '../../types/army';
import {CompactStatCounter} from './CompactStatCounter';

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
  const {canOpenCharacter, openCharacterBook, ensureCharacterBookLookup} =
    useBooks();
  const showBook = canOpenCharacter(character.name);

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
                    accessibilityRole="button"
                    accessibilityLabel="Open character profile"
                    onPress={e => {
                      e.stopPropagation?.();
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
                    {/* Serif lowercase i: tittle, left top lip, stem, bilateral foot */}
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

  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 4,
  },
});
