import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useCharacters} from '../../context/CharacterContext';
import {CharacterCard} from './CharacterCard';

interface CharacterListProps {
  onAddCharacter: () => void;
}

export const CharacterList: React.FC<CharacterListProps> = ({
  onAddCharacter,
}) => {
  const {characters, reorderCharacters} = useCharacters();
  const theme = useTheme();
  const [collapsedCards, setCollapsedCards] = useState<Set<string>>(new Set());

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
        <AddButton inset={false} />
      </View>
    );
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

        <View style={styles.spacer} />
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
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    marginHorizontal: 16,
    marginBottom: 10,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 20,
  },
  emptyText: {
    fontSize: 14,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  addButton: {
    marginVertical: 12,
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
  spacer: {
    height: 8,
  },
});
