/**
 * MESBG Commander
 * @format
 */

import React from 'react';
import {StatusBar} from 'react-native';
import {PaperProvider} from 'react-native-paper';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {themeForFaction} from './constants/nothingTheme';
import {ArmyProvider, useArmy} from './context/ArmyContext';
import {BookProvider} from './context/BookContext';
import {CharacterProvider} from './context/CharacterContext';
import HomeScreen from './src/screens/HomeScreen';

type AppProps = {
  seedDemo?: boolean;
};

function ThemedShell() {
  const {activeFaction} = useArmy();
  const theme = themeForFaction(activeFaction);
  const isEvil = activeFaction === 'evil';

  return (
    <PaperProvider theme={theme}>
      <StatusBar
        barStyle={isEvil ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />
      <HomeScreen />
    </PaperProvider>
  );
}

function App({seedDemo}: AppProps) {
  const doSeed = __DEV__ && !!seedDemo;

  return (
    <SafeAreaProvider>
      <ArmyProvider seedDemo={doSeed}>
        <CharacterProvider seedDemo={doSeed}>
          <BookProvider>
            <ThemedShell />
          </BookProvider>
        </CharacterProvider>
      </ArmyProvider>
    </SafeAreaProvider>
  );
}

export default App;
