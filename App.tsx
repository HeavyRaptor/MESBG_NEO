/**
 * MESBG Army Tracker
 * @format
 */

import React from 'react';
import {StatusBar} from 'react-native';
import {PaperProvider} from 'react-native-paper';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {themeForFaction} from './constants/nothingTheme';
import {ArmyProvider, useArmy} from './context/ArmyContext';
import {CharacterProvider} from './context/CharacterContext';
import HomeScreen from './src/screens/HomeScreen';

function ThemedApp() {
  const {activeFaction} = useArmy();
  const theme = themeForFaction(activeFaction);
  const isEvil = activeFaction === 'evil';

  return (
    <PaperProvider theme={theme}>
      <StatusBar
        barStyle={isEvil ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />
      <CharacterProvider>
        <HomeScreen />
      </CharacterProvider>
    </PaperProvider>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <ArmyProvider>
        <ThemedApp />
      </ArmyProvider>
    </SafeAreaProvider>
  );
}

export default App;
