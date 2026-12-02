import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text, useTheme } from "react-native-paper";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";

interface CompactStatCounterProps {
  label: string;
  value: number;
  maxValue?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
}

export const CompactStatCounter: React.FC<CompactStatCounterProps> = ({
  label,
  value,
  maxValue,
  onIncrement,
  onDecrement,
}) => {
  const theme = useTheme();

  const canIncrement = !maxValue || value < maxValue;
  const canDecrement = value > 0;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.statBlock,
          {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.colors.primary,
          },
        ]}
      >
        <View style={{ backgroundColor: theme.colors.primary }}>
          <Pressable
            onPress={onIncrement}
            disabled={!canIncrement}
            style={({ pressed }) => [
              styles.arrowButton,
              pressed && canIncrement && styles.arrowButtonPressed,
            ]}
          >
            <MaterialIcons
              name="arrow-drop-up"
              size={24}
              color={canIncrement ? theme.colors.onPrimary : "#cccccc"}
            />
          </Pressable>

          <Pressable
            onPress={onDecrement}
            disabled={!canDecrement}
            style={({ pressed }) => [
              styles.arrowButton,
              pressed && canDecrement && styles.arrowButtonPressed,
            ]}
          >
            <MaterialIcons
              name="arrow-drop-down"
              size={24}
              color={canDecrement ? theme.colors.onPrimary : "#cccccc"}
            />
          </Pressable>
        </View>

        <View style={styles.valueContainer}>
          <Text style={[styles.value, { color: theme.colors.onPrimary }]}>
            {value}
          </Text>
        </View>
      </View>

      <Text
        variant="labelLarge"
        style={[styles.label, { color: theme.colors.onSurfaceVariant }]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  statBlock: {
    width: 60,
    height: 60,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#000",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  arrowButton: {
    padding: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  arrowButtonPressed: {
    opacity: 0.7,
  },
  valueContainer: {
    justifyContent: "center",
    alignItems: "center",
    flex: 1,
  },
  value: {
    fontSize: 24,
    fontWeight: "bold",
  },
  label: {
    textAlign: "center",
    marginTop: 2,
  },
});
