import React, {useEffect, useMemo, useState} from 'react';
import {Keyboard, ScrollView, StyleSheet, View} from 'react-native';
import {Button, Dialog, Text, TextInput, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useCharacters} from '../../context/CharacterContext';
import {useContentLayout} from '../../hooks/useContentLayout';

interface CharacterStat {
  statType: 'Wounds' | 'Might' | 'Will' | 'Fate';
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
  const {addCharacter} = useCharacters();
  const theme = useTheme();
  const {dialogMaxWidth} = useContentLayout();

  const [name, setName] = useState('');
  const [wounds, setWounds] = useState('');
  const [might, setMight] = useState('');
  const [will, setWill] = useState('');
  const [fate, setFate] = useState('');
  const [autocompleteInput, setAutocompleteInput] = useState('');
  const [errors, setErrors] = useState<{name?: string}>({});
  const [characterData, setCharacterData] = useState<any[]>([]);

  useEffect(() => {
    try {
      const data = require('../../assets/mesbg_character_data_v2-5.json');
      setCharacterData(Array.isArray(data) ? data : []);
    } catch {
      setCharacterData([]);
    }
  }, []);

  const characterNames = useMemo(
    () => characterData.map((c: any) => c.name).sort(),
    [characterData],
  );

  const filteredSuggestions = useMemo(() => {
    if (!autocompleteInput) {
      return characterNames;
    }
    const lower = autocompleteInput.toLowerCase();
    return characterNames.filter((n: string) => n.toLowerCase().includes(lower));
  }, [autocompleteInput, characterNames]);

  const handleCharacterSelect = (selectedName: string) => {
    Keyboard.dismiss();
    setName(selectedName);
    setAutocompleteInput('');

    const character = characterData.find((c: any) => c.name === selectedName);
    if (character?.statList) {
      character.statList.forEach((stat: CharacterStat) => {
        const value = stat.statNumber.toString();
        if (stat.statType === 'Wounds') {
          setWounds(value);
        } else if (stat.statType === 'Might') {
          setMight(value);
        } else if (stat.statType === 'Will') {
          setWill(value);
        } else if (stat.statType === 'Fate') {
          setFate(value);
        }
      });
    }
  };

  const validateForm = (): boolean => {
    const next: {name?: string} = {};
    if (!name.trim()) {
      next.name = 'Character name is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleAddCharacter = () => {
    if (!validateForm()) {
      return;
    }

    addCharacter(
      name,
      wounds ? parseInt(wounds, 10) : undefined,
      might ? parseInt(might, 10) : undefined,
      will ? parseInt(will, 10) : undefined,
      fate ? parseInt(fate, 10) : undefined,
    );

    setName('');
    setWounds('');
    setMight('');
    setWill('');
    setFate('');
    setAutocompleteInput('');
    setErrors({});
    onDismiss();
  };

  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderRadius: 0,
          alignSelf: 'center',
          width: '100%',
        },
        dialogMaxWidth != null ? {maxWidth: dialogMaxWidth} : null,
      ]}>
      <Dialog.Title
        style={{color: theme.colors.onSurface, letterSpacing: 1}}>
        ADD CHARACTER
      </Dialog.Title>

      <Dialog.ScrollArea style={styles.scrollArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.section}>
            <TextInput
              placeholder="Type character name..."
              value={autocompleteInput}
              onChangeText={setAutocompleteInput}
              mode="outlined"
              style={styles.input}
              outlineColor={theme.colors.outlineVariant}
              activeOutlineColor={NOTHING_RED}
              textColor={theme.colors.onSurface}
              placeholderTextColor={theme.colors.onSurfaceVariant}
            />
            {filteredSuggestions.length > 0 && !!autocompleteInput && (
              <View
                style={[
                  styles.suggestionsList,
                  {borderColor: theme.colors.outlineVariant},
                ]}>
                {filteredSuggestions.slice(0, 8).map((suggestion: string) => (
                  <Button
                    key={suggestion}
                    onPress={() => handleCharacterSelect(suggestion)}
                    style={styles.suggestionItem}
                    labelStyle={[
                      styles.suggestionText,
                      {color: theme.colors.onSurface},
                    ]}>
                    {suggestion}
                  </Button>
                ))}
              </View>
            )}
          </View>

          {!!name && (
            <>
              <TextInput
                label="Character Name"
                value={name}
                onChangeText={setName}
                mode="outlined"
                error={!!errors.name}
                style={styles.input}
                outlineColor={theme.colors.outlineVariant}
                activeOutlineColor={NOTHING_RED}
                textColor={theme.colors.onSurface}
              />
              {!!errors.name && (
                <Text style={[styles.errorText, {color: NOTHING_RED}]}>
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
                  outlineColor={theme.colors.outlineVariant}
                  activeOutlineColor={NOTHING_RED}
                  textColor={theme.colors.onSurface}
                />
                <TextInput
                  label="Might"
                  value={might}
                  onChangeText={setMight}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                  outlineColor={theme.colors.outlineVariant}
                  activeOutlineColor={NOTHING_RED}
                  textColor={theme.colors.onSurface}
                />
                <TextInput
                  label="Will"
                  value={will}
                  onChangeText={setWill}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                  outlineColor={theme.colors.outlineVariant}
                  activeOutlineColor={NOTHING_RED}
                  textColor={theme.colors.onSurface}
                />
                <TextInput
                  label="Fate"
                  value={fate}
                  onChangeText={setFate}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.statInput}
                  outlineColor={theme.colors.outlineVariant}
                  activeOutlineColor={NOTHING_RED}
                  textColor={theme.colors.onSurface}
                />
              </View>
            </>
          )}
        </ScrollView>
      </Dialog.ScrollArea>

      <Dialog.Actions>
        <Button textColor={theme.colors.onSurfaceVariant} onPress={onDismiss}>
          Cancel
        </Button>
        <Button
          onPress={handleAddCharacter}
          mode="contained"
          buttonColor={theme.colors.primary}
          textColor={theme.colors.onPrimary}>
          Add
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
    backgroundColor: 'transparent',
  },
  suggestionsList: {
    borderWidth: 1,
    marginTop: -8,
    marginBottom: 16,
  },
  suggestionItem: {
    justifyContent: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  suggestionText: {
    textAlign: 'left',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  statInput: {
    width: '48%',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  errorText: {
    fontSize: 12,
    marginTop: -12,
    marginBottom: 8,
  },
});
