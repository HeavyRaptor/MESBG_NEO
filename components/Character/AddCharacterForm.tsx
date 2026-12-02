import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Keyboard, ScrollView, StyleSheet, TextInput as RNTextInput, View} from 'react-native';
import {Button, Dialog, Text, TextInput, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useArmy} from '../../context/ArmyContext';
import {useBooks} from '../../context/BookContext';
import {useCharacters} from '../../context/CharacterContext';
import {useContentLayout} from '../../hooks/useContentLayout';
import {ArmyFaction} from '../../types/army';
import {getTrackableMesbgProfiles} from '../../utils/mesbgProfiles';

interface AddCharacterFormProps {
  visible: boolean;
  onDismiss: () => void;
}

function statField(value: number | null | undefined): string {
  return typeof value === 'number' ? String(value) : '';
}

/** Curated catalog names for faction-flavored search placeholders. */
const PLACEHOLDER_POOLS: Record<ArmyFaction, string[]> = {
  good: [
    'Aragorn (Strider)',
    'Gimli, Son of Gloin',
    'Legolas Greenleaf',
    'Frodo Baggins',
    'Gandalf the Grey',
    'Boromir of Gondor',
    'Theoden, King of Rohan',
    'Eomer, Marshal of the Riddermark',
    'Elrond, Master of Rivendell',
    'Samwise Gamgee',
  ],
  evil: [
    'Lurtz, Uruk-hai Scout Captain',
    'Gorbag, Orc Captain',
    'Shagrat, Captain of Cirith Ungol',
    'The Witch-King of Angmar A',
    'Saruman',
    'Gothmog, Lieutenant of Sauron',
    'The Mouth of Sauron',
    'Grishnakh, Orc Captain',
    'Buhrdur, Hill Troll Chieftain',
    'Wild Warg Chieftain',
  ],
};

function pickRandom(names: string[]): string | undefined {
  if (names.length === 0) {
    return undefined;
  }
  return names[Math.floor(Math.random() * names.length)];
}

export const AddCharacterForm: React.FC<AddCharacterFormProps> = ({
  visible,
  onDismiss,
}) => {
  const {addCharacter} = useCharacters();
  const {ensureCharacterBookLookup} = useBooks();
  const {activeFaction} = useArmy();
  const theme = useTheme();
  const {dialogMaxWidth} = useContentLayout();

  const [name, setName] = useState('');
  const [wounds, setWounds] = useState('');
  const [might, setMight] = useState('');
  const [will, setWill] = useState('');
  const [fate, setFate] = useState('');
  const [autocompleteInput, setAutocompleteInput] = useState('');
  const [errors, setErrors] = useState<{name?: string}>({});
  const [characterData, setCharacterData] = useState<
    ReturnType<typeof getTrackableMesbgProfiles>
  >([]);
  const [searchPlaceholder, setSearchPlaceholder] = useState('Search…');
  const searchInputRef = useRef<RNTextInput>(null);

  useEffect(() => {
    try {
      setCharacterData(getTrackableMesbgProfiles());
    } catch {
      setCharacterData([]);
    }
  }, []);

  const characterNames = useMemo(
    () => characterData.map(c => c.name).sort((a, b) => a.localeCompare(b)),
    [characterData],
  );

  const nameSet = useMemo(() => new Set(characterNames), [characterNames]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const pool = PLACEHOLDER_POOLS[activeFaction].filter(n => nameSet.has(n));
    const example =
      pickRandom(pool) ?? pickRandom(characterNames) ?? 'Aragorn (Strider)';
    setSearchPlaceholder(example);

    // After the dialog mounts/animates, focus search so typing starts immediately.
    const t = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(t);
  }, [visible, activeFaction, nameSet, characterNames]);

  const filteredSuggestions = useMemo(() => {
    if (!autocompleteInput) {
      return [];
    }
    const lower = autocompleteInput.toLowerCase();
    return characterNames.filter((n: string) => n.toLowerCase().includes(lower));
  }, [autocompleteInput, characterNames]);

  const showSuggestions =
    filteredSuggestions.length > 0 && !!autocompleteInput;

  const handleCharacterSelect = (selectedName: string) => {
    Keyboard.dismiss();
    setName(selectedName);
    setAutocompleteInput('');

    const character = characterData.find(c => c.name === selectedName);
    if (character) {
      setWounds(statField(character.wounds));
      setMight(statField(character.might));
      setWill(statField(character.will));
      setFate(statField(character.fate));
    }

    // Resolve profile page in army guides in the background; caches hit/miss.
    ensureCharacterBookLookup(selectedName).catch(err =>
      console.warn('Background book lookup failed', err),
    );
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

    ensureCharacterBookLookup(name.trim()).catch(err =>
      console.warn('Background book lookup failed', err),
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
          <View
            style={[
              styles.searchSection,
              (showSuggestions || !!name) && styles.searchSectionSpaced,
            ]}>
            <TextInput
              ref={searchInputRef}
              label="Character Search"
              placeholder={searchPlaceholder}
              value={autocompleteInput}
              onChangeText={setAutocompleteInput}
              mode="outlined"
              style={styles.searchInput}
              outlineColor={theme.colors.outlineVariant}
              activeOutlineColor={NOTHING_RED}
              textColor={theme.colors.onSurface}
              placeholderTextColor={theme.colors.onSurfaceVariant}
              autoFocus={visible}
            />
            {showSuggestions && (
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
  searchSection: {
    marginBottom: 0,
  },
  searchSectionSpaced: {
    marginBottom: 16,
  },
  searchInput: {
    backgroundColor: 'transparent',
  },
  input: {
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  suggestionsList: {
    borderWidth: 1,
    marginTop: 8,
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
