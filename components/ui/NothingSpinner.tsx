import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import {useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';

/**
 * Minimal ¾-arc spinner — round ring with one open quarter, clockwise spin.
 * Occupies the same 32×32 chip box as − / + (invisible border).
 */
export const NothingSpinner: React.FC<{
  size?: number;
  /** When true, use accent red; otherwise onSurface. */
  accent?: boolean;
}> = ({size = 16, accent = false}) => {
  const theme = useTheme();
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const color = accent ? NOTHING_RED : theme.colors.onSurface;
  const stroke = Math.max(1.5, size * 0.12);

  return (
    <View style={styles.chipSlot} accessibilityLabel="Matching profiles">
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: color,
          borderTopColor: 'transparent',
          transform: [{rotate}],
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  /** Match ArmyTracker ChipButton box (minWidth/height 32, pad 8). */
  chipSlot: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
