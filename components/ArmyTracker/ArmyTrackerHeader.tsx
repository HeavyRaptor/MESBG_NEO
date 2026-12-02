import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Text, TextInput, useTheme } from "react-native-paper";
import { useArmy } from "../../context/ArmyContext";

interface ArmyTrackerHeaderProps {
  faction: "good" | "evil";
}

export const ArmyTrackerHeader: React.FC<ArmyTrackerHeaderProps> = ({
  faction,
}) => {
  const {
    armies,
    getBreakingPoint,
    getDefeatedPoint,
    getArmyStatus,
    updateArmySize,
    recordUnitLoss,
  } = useArmy();
  const theme = useTheme();
  const [showSizeInput, setShowSizeInput] = useState(false);
  const [inputValue, setInputValue] = useState(
    armies[faction].totalSize.toString(),
  );

  const army = armies[faction];
  const breakingPoint = getBreakingPoint(faction);
  const defeatedPoint = getDefeatedPoint(faction);
  const status = getArmyStatus(faction);

  const statusColor =
    status === "defeated"
      ? theme.colors.error
      : status === "broken"
        ? "#FF6F00"
        : theme.colors.primary;

  const statusText =
    status === "defeated"
      ? "DEFEATED"
      : status === "broken"
        ? "BROKEN"
        : "NORMAL";

  const handleUpdateSize = (newValue: string) => {
    const numValue = parseInt(newValue, 10);
    if (!isNaN(numValue) && numValue >= 0) {
      updateArmySize(faction, numValue);
      setInputValue(newValue);
    }
  };

  const handleIncrement = (amount: number) => {
    const newSize = Math.max(0, army.totalSize + amount);
    updateArmySize(faction, newSize);
    setInputValue(newSize.toString());
  };

  return (
    <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.headerRow}>
          <View style={styles.factionSection}>
            <Text
              variant="titleLarge"
              style={{ color: theme.colors.primary, fontWeight: "bold" }}
            >
              {faction.toUpperCase()}
            </Text>
          </View>
          <View style={styles.statusSection}>
            <Text
              variant="labelLarge"
              style={{ color: statusColor, fontWeight: "bold" }}
            >
              {statusText}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCompact,
              { backgroundColor: theme.colors.tertiary },
            ]}
          >
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.secondary }}
            >
              Size
            </Text>
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.primary, fontWeight: "bold" }}
            >
              {army.totalSize}
            </Text>
          </View>

          <View
            style={[
              styles.statCompact,
              { backgroundColor: theme.colors.tertiary },
            ]}
          >
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.secondary }}
            >
              50%
            </Text>
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.primary, fontWeight: "bold" }}
            >
              {breakingPoint}
            </Text>
          </View>

          <View
            style={[
              styles.statCompact,
              { backgroundColor: theme.colors.tertiary },
            ]}
          >
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.secondary }}
            >
              25%
            </Text>
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.primary, fontWeight: "bold" }}
            >
              {defeatedPoint}
            </Text>
          </View>

          <View
            style={[
              styles.statCompact,
              { backgroundColor: theme.colors.tertiary },
            ]}
          >
            <Text
              variant="labelSmall"
              style={{ color: theme.colors.secondary }}
            >
              Lost
            </Text>
            <Text
              variant="titleMedium"
              style={{ color: theme.colors.primary, fontWeight: "bold" }}
            >
              {army.unitsLost}
            </Text>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <View style={styles.unitsControls}>
            <Button
              mode="outlined"
              onPress={() => recordUnitLoss(faction, -1)}
              disabled={army.unitsLost === 0}
              style={styles.miniButton}
            >
              −
            </Button>
            <Button
              mode="outlined"
              onPress={() => recordUnitLoss(faction, 1)}
              disabled={army.unitsLost >= army.totalSize}
              style={styles.miniButton}
            >
              +
            </Button>
            <Text
              variant="labelSmall"
              style={{ marginLeft: 8, color: theme.colors.secondary }}
            >
              Units Lost
            </Text>
          </View>

          <Button
            mode="outlined"
            onPress={() => setShowSizeInput(!showSizeInput)}
            compact
            style={styles.toggleButton}
          >
            {showSizeInput ? "Done" : "Edit"}
          </Button>
        </View>

        {showSizeInput && (
          <View style={styles.sizeInputContainer}>
            <View style={styles.sizeInputRow}>
              <Button
                mode="outlined"
                onPress={() => handleIncrement(-5)}
                style={styles.quickButton}
              >
                −5
              </Button>
              <Button
                mode="outlined"
                onPress={() => handleIncrement(-1)}
                style={styles.quickButton}
              >
                −1
              </Button>

              <TextInput
                mode="outlined"
                label="Size"
                value={inputValue}
                onChangeText={handleUpdateSize}
                keyboardType="number-pad"
                style={styles.textInput}
              />

              <Button
                mode="outlined"
                onPress={() => handleIncrement(1)}
                style={styles.quickButton}
              >
                +1
              </Button>
              <Button
                mode="outlined"
                onPress={() => handleIncrement(5)}
                style={styles.quickButton}
              >
                +5
              </Button>
            </View>
          </View>
        )}
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
  },
  cardContent: {
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  factionSection: {
    flex: 1,
  },
  statusSection: {
    alignItems: "flex-end",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 6,
  },
  statCompact: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    borderRadius: 4,
  },
  controlsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  unitsControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  miniButton: {
    minWidth: 32,
  },
  toggleButton: {
    marginLeft: 8,
  },
  sizeInputContainer: {
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingTop: 12,
    marginTop: 8,
  },
  sizeInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  quickButton: {
    paddingHorizontal: 4,
    minWidth: 40,
  },
  textInput: {
    flex: 1,
    height: 40,
  },
});
