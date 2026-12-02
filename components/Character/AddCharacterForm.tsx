import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Dialog, TextInput, useTheme } from "react-native-paper";
import { useCharacters } from "../../context/CharacterContext";

interface CharacterStat {
  statType: "Wounds" | "Might" | "Will" | "Fate" | "Faith";
  statNumber: number;
}

interface AddCharacterFormProps {
  visible: boolean;
  onDismiss: () => void;
}

export const AddCharacterForm: React.FC<AddCharacterFormProps> = ({
  visible,
  onDismiss,
}) => {
  const { addCharacter } = useCharacters();
  const theme = useTheme();

  const [name, setName] = useState("");
  const [wounds, setWounds] = useState("");
  const [might, setMight] = useState("");
  const [will, setWill] = useState("");
  const [faith, setFaith] = useState("");
  const [autocompleteInput, setAutocompleteInput] = useState("");
  const [errors, setErrors] = useState<{ name?: string }>({});
  const [characterData, setCharacterData] = useState<any[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = require("../../assets/mesbg_character_data_v2-5.json");
        setCharacterData(Array.isArray(data) ? data : []);
      } catch {
        setCharacterData([]);
      }
    };
    loadData();
  }, []);

  const characterNames = useMemo(() => {
    return characterData.map((c: any) => c.name).sort();
  }, [characterData]);

  const filteredSuggestions = useMemo(() => {
    if (!autocompleteInput) return characterNames;
    const lower = autocompleteInput.toLowerCase();
    return characterNames.filter((name) => name.toLowerCase().includes(lower));
  }, [autocompleteInput, characterNames]);

  const handleCharacterSelect = (selectedName: string) => {
    setName(selectedName);
    setAutocompleteInput("");

    const character = characterData.find((c: any) => c.name === selectedName);
    if (character && character.statList) {
      character.statList.forEach((stat: CharacterStat) => {
        const value = stat.statNumber.toString();
        if (stat.statType === "Wounds") setWounds(value);
        else if (stat.statType === "Might") setMight(value);
        else if (stat.statType === "Will") setWill(value);
        else if (stat.statType === "Fate" || stat.statType === "Faith")
          setFaith(value);
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: { name?: string } = {};
    if (!name.trim()) {
      newErrors.name = "Character name is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAddCharacter = () => {
    if (validateForm()) {
      const woundsNum = wounds ? parseInt(wounds, 10) : undefined;
      const mightNum = might ? parseInt(might, 10) : undefined;
      const willNum = will ? parseInt(will, 10) : undefined;
      const faithNum = faith ? parseInt(faith, 10) : undefined;

      addCharacter(name, woundsNum, mightNum, willNum, faithNum);

      setName("");
      setWounds("");
      setMight("");
      setWill("");
      setFaith("");
      setAutocompleteInput("");
      setErrors({});
      onDismiss();
    }
  };

  return (
    <Dialog visible={visible} onDismiss={onDismiss}>
      <Dialog.Title>Add New Character</Dialog.Title>

      <Dialog.ScrollArea style={styles.scrollArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.section}>
            <TextInput
              placeholder="Type character name..."
              value={autocompleteInput}
              onChangeText={setAutocompleteInput}
              mode="outlined"
              style={styles.input}
            />
            {filteredSuggestions.length > 0 && autocompleteInput && (
              <View style={styles.suggestionsList}>
                {filteredSuggestions.slice(0, 8).map((suggestion) => (
                  <Button
                    key={suggestion}
                    onPress={() => handleCharacterSelect(suggestion)}
                    style={styles.suggestionItem}
                    labelStyle={styles.suggestionText}
                  >
                    {suggestion}
                  </Button>
                ))}
              </View>
            )}
          </View>

          {name && (
            <>
              <TextInput
                label="Character Name"
                value={name}
                onChangeText={setName}
                mode="outlined"
                error={!!errors.name}
                style={styles.input}
              />
              {errors.name && (
                <Text style={[styles.errorText, { color: theme.colors.error }]}>
                  {errors.name}
                </Text>
              )}

              <View style={styles.statsGrid}>
                <TextInput
                  label="Wounds"
                  value={wounds}
                  onChangeText={setWounds}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                />
                <TextInput
                  label="Might"
                  value={might}
                  onChangeText={setMight}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                />
                <TextInput
                  label="Will"
                  value={will}
                  onChangeText={setWill}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                />
                <TextInput
                  label="Faith/Fate"
                  value={faith}
                  onChangeText={setFaith}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                />
              </View>
            </>
          )}
        </ScrollView>
      </Dialog.ScrollArea>

      <Dialog.Actions>
        <Button onPress={onDismiss}>Cancel</Button>
        <Button onPress={handleAddCharacter} mode="contained">
          Add Character
        </Button>
      </Dialog.Actions>
    </Dialog>
  );
};

const styles = StyleSheet.create({
  scrollArea: {
    maxHeight: 500,
  },
  content: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  section: {
    marginBottom: 16,
  },
  input: {
    marginBottom: 16,
  },
  suggestionsList: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 4,
    marginTop: -8,
    marginBottom: 16,
  },
  suggestionItem: {
    justifyContent: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  suggestionText: {
    textAlign: "left",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  statInput: {
    width: "48%",
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    marginTop: -12,
    marginBottom: 8,
  },
});
