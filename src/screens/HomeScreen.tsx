import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArmyTrackerHeader} from '../../components/ArmyTracker/ArmyTrackerHeader';
import {BooksPanel} from '../../components/Books/BooksPanel';
import {EpubReaderScreen} from '../../components/Books/EpubReaderScreen';
import {AddCharacterForm} from '../../components/Character/AddCharacterForm';
import {CharacterList} from '../../components/Character/CharacterList';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useArmy} from '../../context/ArmyContext';
import {useBooks} from '../../context/BookContext';
import {ArmyFaction} from '../../types/army';

function FactionToggle() {
  const {activeFaction, switchFaction} = useArmy();
  const theme = useTheme();

  const Option = ({value, label}: {value: ArmyFaction; label: string}) => {
    const selected = activeFaction === value;
    return (
      <Pressable
        onPress={() => switchFaction(value)}
        style={({pressed}) => [
          styles.toggleOption,
          {
            backgroundColor: selected
              ? theme.colors.primary
              : 'transparent',
            borderColor: theme.colors.outline,
          },
          pressed && {opacity: 0.75},
        ]}>
        <View
          style={[
            styles.toggleDot,
            {
              backgroundColor: selected
                ? NOTHING_RED
                : theme.colors.outlineVariant,
            },
          ]}
        />
        <Text
          style={[
            styles.toggleLabel,
            {
              color: selected
                ? theme.colors.onPrimary
                : theme.colors.onSurface,
            },
          ]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.toggle, {borderColor: theme.colors.outline}]}>
      <Option value="good" label="GOOD" />
      <Option value="evil" label="EVIL" />
    </View>
  );
}

export default function HomeScreen() {
  const {isLoading} = useArmy();
  const {epubViewer, closeEpubViewer} = useBooks();
  const theme = useTheme();
  const [addCharacterDialogVisible, setAddCharacterDialogVisible] =
    useState(false);
  const [booksOpen, setBooksOpen] = useState(false);

  // Full-bleed background under system bars; only inset the top for the status bar.
  // Bottom inset is applied on the Add Character button so the strip clears the
  // home indicator without leaving an unpainted gap at the screen edge.
  if (isLoading) {
    return (
      <View
        style={[styles.container, {backgroundColor: theme.colors.background}]}>
        <SafeAreaView edges={['top']} style={styles.container} />
      </View>
    );
  }

  return (
    <View
      style={[styles.container, {backgroundColor: theme.colors.background}]}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.factionWrap}>
              <FactionToggle />
            </View>
            <Pressable
              onPress={() => setBooksOpen(true)}
              style={({pressed}) => [
                styles.booksBtn,
                {
                  borderColor: theme.colors.outline,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <Text
                style={[styles.booksLabel, {color: theme.colors.onSurface}]}>
                BOOKS
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.content}>
          <ArmyTrackerHeader />
          <CharacterList
            onAddCharacter={() => setAddCharacterDialogVisible(true)}
          />
        </View>

        <AddCharacterForm
          visible={addCharacterDialogVisible}
          onDismiss={() => setAddCharacterDialogVisible(false)}
        />
      </SafeAreaView>

      {/* Outside SafeAreaView so absolute fill isn't under the status bar padding box. */}
      {booksOpen ? <BooksPanel onClose={() => setBooksOpen(false)} /> : null}
      {epubViewer ? (
        <EpubReaderScreen request={epubViewer} onClose={closeEpubViewer} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  factionWrap: {
    flex: 1,
  },
  booksBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  booksLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  toggle: {
    flexDirection: 'row',
    borderWidth: 1,
  },
  toggleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderWidth: 0,
  },
  toggleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  toggleLabel: {
    fontSize: 13,
    letterSpacing: 2,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
});
