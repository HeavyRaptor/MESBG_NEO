import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useArmy} from '../../context/ArmyContext';
import {useCharacters} from '../../context/CharacterContext';
import {useContentLayout} from '../../hooks/useContentLayout';
import {CharacterCard} from './CharacterCard';

interface CharacterListProps {
  onAddCharacter: () => void;
}

export const CharacterList: React.FC<CharacterListProps> = ({
  onAddCharacter,
}) => {
  const {characters, reorderCharacters, seedDemoCharacters} = useCharacters();
  const {seedDemoArmies} = useArmy();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {columns} = useContentLayout();
  const [collapsedCards, setCollapsedCards] = useState<Set<string>>(new Set());
  // Keep the button clear of the gesture/nav bar; background still paints edge-to-edge.
  const addButtonBottomPad = 12 + Math.max(insets.bottom, 0);

  const loadDemo = () => {
    if (!__DEV__) {
      return;
    }
    seedDemoArmies();
    seedDemoCharacters();
  };

  const toggleCollapsed = (characterId: string) => {
    setCollapsedCards(prev => {
      const next = new Set(prev);
      if (next.has(characterId)) {
        next.delete(characterId);
      } else {
        next.add(characterId);
      }
      return next;
    });
  };

  const handleMoveUp = (index: number) => {
    if (index > 0) {
      reorderCharacters(index, index - 1);
    }
  };

  const handleMoveDown = (index: number) => {
    if (index < characters.length - 1) {
      reorderCharacters(index, index + 1);
    }
  };

  const AddButton = ({inset = true}: {inset?: boolean}) => (
    <Pressable
      onPress={onAddCharacter}
      style={({pressed}) => [
        styles.addButton,
        inset ? styles.addButtonInset : styles.addButtonFlush,
        {
          backgroundColor: theme.colors.primary,
          opacity: pressed ? 0.8 : 1,
          marginBottom: addButtonBottomPad,
        },
      ]}>
      <View style={[styles.addDot, {backgroundColor: NOTHING_RED}]} />
      <Text style={[styles.addLabel, {color: theme.colors.onPrimary}]}>
        ADD CHARACTER
      </Text>
    </Pressable>
  );

  if (characters.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text
          style={[styles.emptyText, {color: theme.colors.onSurfaceVariant}]}>
          No characters yet
        </Text>
        {__DEV__ ? (
          <Pressable
            onPress={loadDemo}
            style={({pressed}) => [
              styles.devSeedButton,
              {
                borderColor: theme.colors.outline,
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <Text
              style={[
                styles.devSeedLabel,
                {color: theme.colors.onSurfaceVariant},
              ]}>
              LOAD DEMO DATA
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.emptySpacer} />
        <AddButton />
      </View>
    );
  }

  const useGrid = columns > 1;
  const listPad = 16;
  const columnGap = 10;
  const rowGap = 12;

  const gridRows: {character: (typeof characters)[number]; index: number}[][] =
    [];
  if (useGrid) {
    for (let i = 0; i < characters.length; i += columns) {
      gridRows.push(
        characters
          .slice(i, i + columns)
          .map((character, offset) => ({character, index: i + offset})),
      );
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Text
          style={[styles.title, {color: theme.colors.onSurfaceVariant}]}>
          CHARACTERS
        </Text>

        {useGrid ? (
          <View style={[styles.grid, {paddingHorizontal: listPad}]}>
            {gridRows.map((row, rowIndex) => (
              <View
                key={`row-${rowIndex}`}
                style={[styles.gridRow, {gap: columnGap, marginBottom: rowGap}]}>
                {row.map(({character, index}) => (
                  <View key={character.id} style={styles.gridCell}>
                    <CharacterCard
                      character={character}
                      onMoveUp={() => handleMoveUp(index)}
                      onMoveDown={() => handleMoveDown(index)}
                      isFirst={index === 0}
                      isLast={index === characters.length - 1}
                      collapsed={collapsedCards.has(character.id)}
                      onToggleCollapsed={() => toggleCollapsed(character.id)}
                      flush
                      clampName
                    />
                  </View>
                ))}
                {/* Keep incomplete last row columns aligned. */}
                {Array.from({length: columns - row.length}).map((_, pad) => (
                  <View key={`pad-${rowIndex}-${pad}`} style={styles.gridCell} />
                ))}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.stack}>
            {characters.map((character, index) => (
              <CharacterCard
                key={character.id}
                character={character}
                onMoveUp={() => handleMoveUp(index)}
                onMoveDown={() => handleMoveDown(index)}
                isFirst={index === 0}
                isLast={index === characters.length - 1}
                collapsed={collapsedCards.has(character.id)}
                onToggleCollapsed={() => toggleCollapsed(character.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <AddButton />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  title: {
    marginHorizontal: 16,
    marginBottom: 10,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  grid: {
    flexDirection: 'column',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
  },
  stack: {
    flexDirection: 'column',
    // CharacterCard owns horizontal/vertical margins on phone
  },
  emptyContainer: {
    flex: 1,
    paddingTop: 24,
  },
  emptySpacer: {
    flex: 1,
  },
  emptyText: {
    fontSize: 14,
    letterSpacing: 0.5,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  devSeedButton: {
    alignSelf: 'center',
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  devSeedLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  addButton: {
    marginTop: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  addButtonInset: {
    marginHorizontal: 16,
  },
  addButtonFlush: {
    alignSelf: 'stretch',
    marginHorizontal: 0,
  },
  addDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  addLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
  },
});
