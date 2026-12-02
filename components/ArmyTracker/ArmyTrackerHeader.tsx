import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, TextInput, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useArmy} from '../../context/ArmyContext';

export const ArmyTrackerHeader: React.FC = () => {
  const {
    activeFaction: faction,
    armies,
    getBreakingPoint,
    getDefeatedPoint,
    getArmyStatus,
    updateArmySize,
    recordUnitLoss,
  } = useArmy();
  const theme = useTheme();
  const [showSizeInput, setShowSizeInput] = useState(false);
  const [inputValue, setInputValue] = useState(
    armies[faction].totalSize.toString(),
  );

  useEffect(() => {
    setInputValue(armies[faction].totalSize.toString());
  }, [armies, faction]);

  const army = armies[faction];
  const breakingPoint = getBreakingPoint(faction);
  const defeatedPoint = getDefeatedPoint(faction);
  const status = getArmyStatus(faction);

  // Nothing-style: mono hierarchy for warnings; red only for the critical state.
  const statusColor =
    status === 'defeated'
      ? NOTHING_RED
      : status === 'broken'
        ? theme.colors.onSurface
        : theme.colors.onSurfaceVariant;

  const statusText =
    status === 'defeated'
      ? 'DEFEATED'
      : status === 'broken'
        ? 'BROKEN'
        : 'NORMAL';

  const handleUpdateSize = (newValue: string) => {
    const numValue = parseInt(newValue, 10);
    if (!isNaN(numValue) && numValue >= 0) {
      updateArmySize(faction, numValue);
      setInputValue(newValue);
    }
  };

  const handleIncrement = (amount: number) => {
    const newSize = Math.max(0, army.totalSize + amount);
    updateArmySize(faction, newSize);
    setInputValue(newSize.toString());
  };

  const StatCell = ({label, value}: {label: string; value: number}) => (
    <View
      style={[
        styles.statCell,
        {
          borderColor: theme.colors.outlineVariant,
          backgroundColor: theme.colors.surfaceVariant,
        },
      ]}>
      <Text style={[styles.statLabel, {color: theme.colors.onSurfaceVariant}]}>
        {label}
      </Text>
      <Text style={[styles.statValue, {color: theme.colors.onSurface}]}>
        {value}
      </Text>
    </View>
  );

  const ChipButton = ({
    label,
    onPress,
    disabled,
    accent,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    accent?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({pressed}) => [
        styles.chip,
        {
          borderColor: accent ? NOTHING_RED : theme.colors.outline,
          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
        },
      ]}>
      <Text
        style={[
          styles.chipLabel,
          {color: accent ? NOTHING_RED : theme.colors.onSurface},
        ]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.panel,
        {
          borderColor: theme.colors.outline,
          backgroundColor: theme.colors.surface,
        },
      ]}>
      <View style={styles.headerRow}>
        <Text style={[styles.factionTitle, {color: theme.colors.onSurface}]}>
          {faction.toUpperCase()}
        </Text>
        <View style={styles.statusRow}>
          {status === 'broken' && (
            <View
              style={[
                styles.statusRing,
                {borderColor: theme.colors.onSurface},
              ]}
            />
          )}
          {status === 'defeated' && (
            <View style={[styles.statusDot, {backgroundColor: NOTHING_RED}]} />
          )}
          <Text style={[styles.statusText, {color: statusColor}]}>
            {statusText}
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatCell label="SIZE" value={army.totalSize} />
        <StatCell label="50%" value={breakingPoint} />
        <StatCell label="25%" value={defeatedPoint} />
        <StatCell label="LOST" value={army.unitsLost} />
      </View>

      <View style={styles.controlsRow}>
        <View style={styles.unitsControls}>
          <ChipButton
            label="−"
            onPress={() => recordUnitLoss(faction, -1)}
            disabled={army.unitsLost === 0}
          />
          <ChipButton
            label="+"
            onPress={() => recordUnitLoss(faction, 1)}
            disabled={army.unitsLost >= army.totalSize}
          />
          <Text
            style={[styles.unitsLabel, {color: theme.colors.onSurfaceVariant}]}>
            UNITS LOST
          </Text>
        </View>

        <ChipButton
          label={showSizeInput ? 'DONE' : 'EDIT'}
          onPress={() => setShowSizeInput(!showSizeInput)}
          accent
        />
      </View>

      {showSizeInput && (
        <View
          style={[
            styles.sizeInputContainer,
            {borderTopColor: theme.colors.outlineVariant},
          ]}>
          <View style={styles.sizeInputRow}>
            <ChipButton label="−5" onPress={() => handleIncrement(-5)} />
            <ChipButton label="−1" onPress={() => handleIncrement(-1)} />
            <TextInput
              mode="outlined"
              value={inputValue}
              onChangeText={handleUpdateSize}
              keyboardType="number-pad"
              style={styles.textInput}
              outlineColor={theme.colors.outline}
              activeOutlineColor={NOTHING_RED}
              textColor={theme.colors.onSurface}
              dense
            />
            <ChipButton label="+1" onPress={() => handleIncrement(1)} />
            <ChipButton label="+5" onPress={() => handleIncrement(5)} />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    marginHorizontal: 16,
    borderWidth: 1,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  factionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusRing: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderWidth: 1,
  },
  statLabel: {
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: '600',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  unitsControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  unitsLabel: {
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: '600',
    marginLeft: 4,
  },
  chip: {
    borderWidth: 1,
    minWidth: 36,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sizeInputContainer: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 12,
  },
  sizeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textInput: {
    flex: 1,
    height: 40,
    backgroundColor: 'transparent',
  },
});
