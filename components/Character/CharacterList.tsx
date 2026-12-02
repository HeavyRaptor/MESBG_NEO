import React, { useState } from "react";
import { StyleSheet, ScrollView, View } from "react-native";
import { Text, Button, useTheme } from "react-native-paper";
import { useCharacters } from "../../context/CharacterContext";
import { CharacterCard } from "./CharacterCard";

interface CharacterListProps {
  onAddCharacter: () => void;
}

export const CharacterList: React.FC<CharacterListProps> = ({
  onAddCharacter,
}) => {
  const { characters, reorderCharacters } = useCharacters();
  const theme = useTheme();
  const [collapsedCards, setCollapsedCards] = useState<Set<string>>(new Set());

  const toggleCollapsed = (characterId: string) => {
    setCollapsedCards((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(characterId)) {
        newSet.delete(characterId);
      } else {
        newSet.add(characterId);
      }
      return newSet;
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

  if (characters.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text variant="bodyLarge" style={{ textAlign: "center" }}>
          No characters yet. Add one to get started!
        </Text>
        <Button
          mode="contained"
          onPress={onAddCharacter}
          style={styles.addButton}
        >
          Add Character
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        <Text
          variant="titleMedium"
          style={[styles.title, { color: theme.colors.secondary }]}
        >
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

      <Button
        mode="contained"
        onPress={onAddCharacter}
        style={styles.addButton}
        icon="plus"
      >
        Add Character
      </Button>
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
    paddingVertical: 12,
  },
  title: {
    marginHorizontal: 12,
    marginVertical: 8,
    fontWeight: "bold",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  addButton: {
    marginHorizontal: 12,
    marginVertical: 12,
  },
  spacer: {
    height: 12,
  },
});
