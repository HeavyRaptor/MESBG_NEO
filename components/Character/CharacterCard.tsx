import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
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
}) => {
  const theme = useTheme();
  const {incrementCharacterStat, decrementCharacterStat, deleteCharacter} =
    useCharacters();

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
            <Text
              style={[styles.name, {color: theme.colors.onSurface, flex: 1}]}>
              {character.name}
            </Text>
            {!collapsed && (
              <View style={styles.actions}>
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
  name: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  actions: {
    flexDirection: 'row',
    gap: 4,
  },
  action: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minWidth: 32,
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 4,
  },
});
