import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SegmentedButtons, useTheme } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArmyTrackerHeader } from "../../components/ArmyTracker/ArmyTrackerHeader";
import { AddCharacterForm } from "../../components/Character/AddCharacterForm";
import { CharacterList } from "../../components/Character/CharacterList";
import { useArmy } from "../../context/ArmyContext";

export default function HomeScreen() {
  const { activeFaction, switchFaction, isLoading } = useArmy();
  const theme = useTheme();
  const [addCharacterDialogVisible, setAddCharacterDialogVisible] =
    useState(false);

  if (isLoading) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={[styles.container, { backgroundColor: theme.colors.background }]}
      >
        <View style={styles.loadingContainer} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <SegmentedButtons
          value={activeFaction}
          onValueChange={(value) => switchFaction(value as "good" | "evil")}
          buttons={[
            { value: "good", label: "GOOD" },
            { value: "evil", label: "EVIL" },
          ]}
          style={styles.segmentedButtons}
        />
      </View>

      <View style={styles.content}>
        <ArmyTrackerHeader faction={activeFaction} />
        <CharacterList
          onAddCharacter={() => setAddCharacterDialogVisible(true)}
        />
      </View>

      <AddCharacterForm
        visible={addCharacterDialogVisible}
        onDismiss={() => setAddCharacterDialogVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  segmentedButtons: {
    width: "100%",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
