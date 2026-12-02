/**
 * MESBG Army Tracker
 * @format
 */

import React from 'react';
import {StatusBar} from 'react-native';
import {MD3LightTheme, PaperProvider} from 'react-native-paper';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ArmyProvider} from './context/ArmyContext';
import {CharacterProvider} from './context/CharacterContext';
import HomeScreen from './src/screens/HomeScreen';

const customLightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#4c9e61',
    secondary: '#283618',
    tertiary: '#e1fce1',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceVariant: '#f5f5f5',
  },
};

function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={customLightTheme}>
        <ArmyProvider>
          <CharacterProvider>
            <StatusBar barStyle="dark-content" />
            <HomeScreen />
          </CharacterProvider>
        </ArmyProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

export default App;
