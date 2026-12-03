import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';

interface CompactStatCounterProps {
  label: string;
  value: number;
  /** Starting value — when value is above this, the number is muted grey. */
  maxValue?: number;
  /** When true and value is 0, the number uses the red accent (wounds). */
  accentWhenZero?: boolean;
  onIncrement?: () => void;
  onDecrement?: () => void;
}

export const CompactStatCounter: React.FC<CompactStatCounterProps> = ({
  label,
  value,
  maxValue,
  accentWhenZero = false,
  onIncrement,
  onDecrement,
}) => {
  const theme = useTheme();
  const canDecrement = value > 0;
  const overMax = maxValue != null && value > maxValue;
  const zeroAccent = accentWhenZero && value === 0;

  const valueColor = zeroAccent
    ? NOTHING_RED
    : overMax
      ? theme.colors.onSurfaceVariant
      : theme.colors.onSurface;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.statBlock,
          {
            borderColor: theme.colors.outline,
            backgroundColor: theme.colors.surface,
          },
        ]}>
        <Pressable
          onPress={onIncrement}
          style={({pressed}) => [
            styles.arrowButton,
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.arrow, {color: theme.colors.onSurface}]}>▲</Text>
        </Pressable>

        <View style={styles.valueContainer}>
          <Text style={[styles.value, {color: valueColor}]}>{value}</Text>
        </View>

        <Pressable
          onPress={onDecrement}
          disabled={!canDecrement}
          style={({pressed}) => [
            styles.arrowButton,
            pressed && canDecrement && styles.pressed,
            {opacity: canDecrement ? 1 : 0.3},
          ]}>
          <Text style={[styles.arrow, {color: theme.colors.onSurface}]}>▼</Text>
        </Pressable>
      </View>

      <Text style={[styles.label, {color: theme.colors.onSurfaceVariant}]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  statBlock: {
    width: 56,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
  },
  arrowButton: {
    width: '100%',
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
  arrow: {
    fontSize: 8,
    lineHeight: 10,
  },
  valueContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
    minHeight: 28,
  },
  value: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 9,
    letterSpacing: 0.8,
    fontWeight: '600',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
