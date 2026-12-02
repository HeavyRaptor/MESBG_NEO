import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

interface StatDisplayProps {
  label: string;
  value: number;
  maxValue?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onIncrementLarge?: () => void;
  onDecrementLarge?: () => void;
}

export const StatDisplay: React.FC<StatDisplayProps> = ({
  label,
  value,
  maxValue,
  onIncrement,
  onDecrement,
  onIncrementLarge,
  onDecrementLarge,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <Text
        variant="bodySmall"
        style={{ color: theme.colors.secondary, alignSelf: "center" }}
      >
        {label}
      </Text>

      <View style={styles.statRow}>
        <Button
          mode="outlined"
          onPress={onDecrement}
          disabled={!onDecrement || value === 0}
          style={styles.smallButton}
        >
          −
        </Button>

        <Text
          variant="headlineSmall"
          style={[styles.value, { color: theme.colors.primary }]}
        >
          {value}
          {maxValue && ` / ${maxValue}`}
        </Text>

        <Button
          mode="outlined"
          onPress={onIncrement}
          disabled={!onIncrement || (maxValue ? value >= maxValue : false)}
          style={styles.smallButton}
        >
          +
        </Button>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 4,
  },
  statRow: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 4,
  },
  smallButton: {
    minWidth: 32,
    paddingHorizontal: 2,
  },
  value: {
    minWidth: 50,
    textAlign: "center",
  },
});
