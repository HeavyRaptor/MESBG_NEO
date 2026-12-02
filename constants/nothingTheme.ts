import {MD3DarkTheme, MD3LightTheme, MD3Theme} from 'react-native-paper';

/** Nothing-inspired accent — used sparingly for status / primary CTAs */
export const NOTHING_RED = '#D71921';

const baseFonts = MD3LightTheme.fonts;

export const nothingGoodTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 0,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#111111',
    onPrimary: '#FFFFFF',
    primaryContainer: '#111111',
    onPrimaryContainer: '#FFFFFF',
    secondary: '#6B6B6B',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#F0F0F0',
    onSecondaryContainer: '#111111',
    tertiary: '#F0F0F0',
    onTertiary: '#111111',
    background: '#FFFFFF',
    onBackground: '#111111',
    surface: '#FFFFFF',
    onSurface: '#111111',
    surfaceVariant: '#F5F5F5',
    onSurfaceVariant: '#6B6B6B',
    outline: '#111111',
    outlineVariant: '#D0D0D0',
    error: NOTHING_RED,
    onError: '#FFFFFF',
    errorContainer: '#FFE8EA',
    onErrorContainer: NOTHING_RED,
    inverseSurface: '#111111',
    inverseOnSurface: '#FFFFFF',
    inversePrimary: '#FFFFFF',
    elevation: {
      level0: 'transparent',
      level1: '#FFFFFF',
      level2: '#FFFFFF',
      level3: '#FFFFFF',
      level4: '#FFFFFF',
      level5: '#FFFFFF',
    },
  },
  fonts: baseFonts,
};

export const nothingEvilTheme: MD3Theme = {
  ...MD3DarkTheme,
  roundness: 0,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#FFFFFF',
    onPrimary: '#111111',
    primaryContainer: '#FFFFFF',
    onPrimaryContainer: '#111111',
    secondary: '#A3A3A3',
    onSecondary: '#111111',
    secondaryContainer: '#1A1A1A',
    onSecondaryContainer: '#FFFFFF',
    tertiary: '#1A1A1A',
    onTertiary: '#FFFFFF',
    background: '#000000',
    onBackground: '#FFFFFF',
    surface: '#000000',
    onSurface: '#FFFFFF',
    surfaceVariant: '#141414',
    onSurfaceVariant: '#A3A3A3',
    outline: '#FFFFFF',
    outlineVariant: '#333333',
    error: NOTHING_RED,
    onError: '#FFFFFF',
    errorContainer: '#3A0A0E',
    onErrorContainer: NOTHING_RED,
    inverseSurface: '#FFFFFF',
    inverseOnSurface: '#111111',
    inversePrimary: '#111111',
    elevation: {
      level0: 'transparent',
      level1: '#000000',
      level2: '#000000',
      level3: '#000000',
      level4: '#000000',
      level5: '#000000',
    },
  },
  fonts: MD3DarkTheme.fonts,
};

export function themeForFaction(faction: 'good' | 'evil'): MD3Theme {
  return faction === 'evil' ? nothingEvilTheme : nothingGoodTheme;
}
