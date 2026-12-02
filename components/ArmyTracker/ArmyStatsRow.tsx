import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Text, useTheme } from "react-native-paper";
import { useArmy } from "../../context/ArmyContext";

interface ArmyStatsRowProps {
  faction: "good" | "evil";
}

export const ArmyStatsRow: React.FC<ArmyStatsRowProps> = ({ faction }) => {
  const { armies, recordUnitLoss } = useArmy();
  const theme = useTheme();

  const army = armies[faction];

  return (
    <Card style={styles.card}>
      <Card.Content>
        <View style={styles.container}>
          <View style={styles.section}>
            <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
              UNITS LOST
            </Text>
            <View style={styles.statRow}>
              <Button
                mode="outlined"
                onPress={() => recordUnitLoss(faction, -1)}
                disabled={army.unitsLost === 0}
              >
                −
              </Button>
              <Text
                variant="headlineSmall"
                style={[styles.statValue, { color: theme.colors.primary }]}
              >
                {army.unitsLost}
              </Text>
              <Button
                mode="outlined"
                onPress={() => recordUnitLoss(faction, 1)}
                disabled={army.unitsLost >= army.totalSize}
              >
                +
              </Button>
            </View>
          </View>
        </View>
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
  },
  container: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  section: {
    flex: 1,
    alignItems: "center",
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
  },
  statValue: {
    minWidth: 40,
    textAlign: "center",
  },
  divider: {
    width: 1,
    height: 60,
    backgroundColor: "#e0e0e0",
    marginHorizontal: 8,
  },
});
