import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button, Card, Text, useTheme } from "react-native-paper";
import { useCharacters } from "../../context/CharacterContext";
import { Character } from "../../types/army";
import { CompactStatCounter } from "./CompactStatCounter";

interface CharacterCardProps {
  character: Character;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

export const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  collapsed = false,
  onToggleCollapsed,
}) => {
  const theme = useTheme();
  const { incrementCharacterStat, decrementCharacterStat, deleteCharacter } =
    useCharacters();

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onToggleCollapsed}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.colors.surface },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content
            style={
              collapsed ? styles.cardContentCollapsed : styles.cardContent
            }
          >
            <View style={styles.header}>
              <Text
                variant="titleMedium"
                style={{ flex: 1, fontWeight: "bold" }}
              >
                {character.name}
              </Text>
              {!collapsed && (
                <>
                  <View style={styles.reorderControls}>
                    <Button
                      icon="arrow-up"
                      mode="outlined"
                      disabled={isFirst}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        onMoveUp?.();
                      }}
                    >
                      Up
                    </Button>
                    <Button
                      icon="arrow-down"
                      mode="outlined"
                      disabled={isLast}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        onMoveDown?.();
                      }}
                    >
                      Down
                    </Button>
                  </View>
                  <Button
                    icon="delete"
                    mode="text"
                    textColor={theme.colors.error}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      deleteCharacter(character.id);
                    }}
                  >
                    Delete
                  </Button>
                </>
              )}
            </View>

            <View style={styles.statsContainer}>
              <CompactStatCounter
                label="Wounds"
                value={character.wounds}
                maxValue={character.maxWounds}
                onIncrement={() =>
                  incrementCharacterStat(character.id, "wounds", 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, "wounds", 1)
                }
              />

              <CompactStatCounter
                label="Might"
                value={character.might}
                onIncrement={() =>
                  incrementCharacterStat(character.id, "might", 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, "might", 1)
                }
              />

              <CompactStatCounter
                label="Will"
                value={character.will}
                onIncrement={() =>
                  incrementCharacterStat(character.id, "will", 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, "will", 1)
                }
              />

              <CompactStatCounter
                label="Faith"
                value={character.faith}
                onIncrement={() =>
                  incrementCharacterStat(character.id, "faith", 1)
                }
                onDecrement={() =>
                  decrementCharacterStat(character.id, "faith", 1)
                }
              />
            </View>
          </Card.Content>
        </Card>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 12,
    marginVertical: 6,
  },
  card: {
    marginBottom: 4,
  },
  cardContent: {
    paddingVertical: 8,
  },
  cardContentCollapsed: {
    paddingVertical: 4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 2,
    paddingHorizontal: 4,
  },
  reorderControls: {
    flexDirection: "row",
    gap: 4,
    justifyContent: "flex-end",
  },
});
