import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Text, TextInput, useTheme } from "react-native-paper";
import { useArmy } from "../../context/ArmyContext";

interface ArmySizeInputProps {
  faction: "good" | "evil";
}

export const ArmySizeInput: React.FC<ArmySizeInputProps> = ({ faction }) => {
  const { armies, updateArmySize } = useArmy();
  const theme = useTheme();
  const [inputValue, setInputValue] = useState(
    armies[faction].totalSize.toString(),
  );

  useEffect(() => {
    setInputValue(armies[faction].totalSize.toString());
  }, [armies, faction]);

  const handleUpdateSize = (newValue: string) => {
    const numValue = parseInt(newValue, 10);
    if (!isNaN(numValue) && numValue >= 0) {
      updateArmySize(faction, numValue);
      setInputValue(newValue);
    }
  };

  const handleIncrement = (amount: number) => {
    const newSize = Math.max(0, armies[faction].totalSize + amount);
    updateArmySize(faction, newSize);
    setInputValue(newSize.toString());
  };

  return (
    <Card style={styles.card}>
      <Card.Content>
        <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
          SET ARMY SIZE
        </Text>

        <View style={styles.inputRow}>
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
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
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
