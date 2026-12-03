import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, TextInput, useTheme} from 'react-native-paper';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useArmy} from '../../context/ArmyContext';
import {useBooks} from '../../context/BookContext';
import {useContentLayout} from '../../hooks/useContentLayout';
import {NothingSpinner} from '../ui/NothingSpinner';

const CHIP_SQUARE = 32;
const CHIP_GAP = 6;
/** Same footprint as two chip squares + one gap (− / + cluster). */
const EDIT_CHIP_WIDTH = CHIP_SQUARE * 2 + CHIP_GAP;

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
  const {isMatchingProfiles} = useBooks();
  const theme = useTheme();
  const {isTablet} = useContentLayout();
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
        : 'WILLING';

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

  const StatusBadge = () => (
    <View style={styles.statusRow}>
      {status === 'broken' && (
        <View
          style={[styles.statusRing, {borderColor: theme.colors.onSurface}]}
        />
      )}
      {status === 'defeated' && (
        <View style={[styles.statusDot, {backgroundColor: NOTHING_RED}]} />
      )}
      {status === 'normal' && (
        <View
          style={[
            styles.statusDot,
            {backgroundColor: theme.colors.outlineVariant},
          ]}
        />
      )}
      <Text
        style={[styles.statusText, {color: statusColor}]}
        numberOfLines={1}>
        {statusText}
      </Text>
    </View>
  );

  const ChipButton = ({
    label,
    onPress,
    disabled,
    accent,
    width,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    accent?: boolean;
    width?: number;
  }) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({pressed}) => [
        styles.chip,
        width != null && {width, paddingHorizontal: 0},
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

  const SizeEditor = () =>
    showSizeInput ? (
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
    ) : null;

  if (!isTablet) {
    const StatCell = ({label, value}: {label: string; value: number}) => (
      <View
        style={[
          styles.statCell,
          {
            borderColor: theme.colors.outlineVariant,
            backgroundColor: theme.colors.surfaceVariant,
          },
        ]}>
        <Text
          style={[styles.statCellLabel, {color: theme.colors.onSurfaceVariant}]}>
          {label}
        </Text>
        <Text style={[styles.statCellValue, {color: theme.colors.onSurface}]}>
          {value}
        </Text>
      </View>
    );

    return (
      <View
        style={[
          styles.phonePanel,
          {
            borderColor: theme.colors.outline,
            backgroundColor: theme.colors.surface,
          },
        ]}>
        <View style={styles.phoneHeaderRow}>
          <Text style={[styles.phoneFactionTitle, {color: theme.colors.onSurface}]}>
            {faction.toUpperCase()}
          </Text>
          <StatusBadge />
        </View>

        <View style={styles.phoneStatsRow}>
          <StatCell label="SIZE" value={army.totalSize} />
          <StatCell label="50%" value={breakingPoint} />
          <StatCell label="25%" value={defeatedPoint} />
          <StatCell label="LOST" value={army.unitsLost} />
        </View>

        <View style={styles.phoneControlsRow}>
          <Text
            style={[
              styles.phoneUnitsLabel,
              {color: theme.colors.onSurfaceVariant},
            ]}>
            UNITS LOST
          </Text>
          <View style={styles.phoneEditCluster}>
            {isMatchingProfiles ? <NothingSpinner accent /> : null}
            <ChipButton
              label="−"
              width={CHIP_SQUARE}
              onPress={() => recordUnitLoss(faction, -1)}
              disabled={army.unitsLost === 0}
            />
            <ChipButton
              label="+"
              width={CHIP_SQUARE}
              onPress={() => recordUnitLoss(faction, 1)}
              disabled={army.unitsLost >= army.totalSize}
            />
            <ChipButton
              label={showSizeInput ? 'DONE' : 'EDIT'}
              width={EDIT_CHIP_WIDTH}
              onPress={() => setShowSizeInput(!showSizeInput)}
              accent
            />
          </View>
        </View>

        <SizeEditor />
      </View>
    );
  }

  const StripStat = ({label, value}: {label: string; value: number}) => (
    <View style={styles.stripStat}>
      <Text
        style={[styles.stripStatLabel, {color: theme.colors.onSurfaceVariant}]}
        numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.stripStatValue, {color: theme.colors.onSurface}]}
        numberOfLines={1}>
        {value}
      </Text>
    </View>
  );

  return (
    <View
      style={[
        styles.tabletPanel,
        {
          borderColor: theme.colors.outline,
          backgroundColor: theme.colors.surface,
        },
      ]}>
      <View style={styles.strip}>
        <View style={styles.identity}>
          <View style={styles.factionTitleBox}>
            <Text
              style={[styles.factionTitle, {color: theme.colors.onSurface}]}
              numberOfLines={1}>
              {faction.toUpperCase()}
            </Text>
          </View>
          <StatusBadge />
        </View>

        <View style={styles.statsCluster}>
          <StripStat label="SIZE" value={army.totalSize} />
          <StripStat label="50%" value={breakingPoint} />
          <StripStat label="25%" value={defeatedPoint} />
          <StripStat label="LOST" value={army.unitsLost} />
        </View>

        <View style={styles.flexSpace} />

        <View style={styles.actions}>
          {isMatchingProfiles ? <NothingSpinner accent /> : null}
          <ChipButton
            label="−"
            width={CHIP_SQUARE}
            onPress={() => recordUnitLoss(faction, -1)}
            disabled={army.unitsLost === 0}
          />
          <ChipButton
            label="+"
            width={CHIP_SQUARE}
            onPress={() => recordUnitLoss(faction, 1)}
            disabled={army.unitsLost >= army.totalSize}
          />
          <ChipButton
            label={showSizeInput ? 'DONE' : 'EDIT'}
            width={EDIT_CHIP_WIDTH}
            onPress={() => setShowSizeInput(!showSizeInput)}
            accent
          />
        </View>
      </View>

      <SizeEditor />
    </View>
  );
};

const styles = StyleSheet.create({
  // Shared
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    height: 32,
    // Wide enough for "DEFEATED" + indicator; content flush right so
    // WILLING → BROKEN → DEFEATED swaps don't wander left.
    width: 92,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusRing: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    flexShrink: 1,
  },
  chip: {
    borderWidth: 1,
    minWidth: CHIP_SQUARE,
    height: CHIP_SQUARE,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  sizeInputContainer: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 10,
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

  // Phone — original boxed tracker
  phonePanel: {
    marginHorizontal: 16,
    borderWidth: 1,
    padding: 14,
  },
  phoneHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  phoneFactionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 3,
  },
  phoneStatsRow: {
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
  statCellLabel: {
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: '600',
    marginBottom: 4,
  },
  statCellValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  phoneControlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  phoneUnitsLabel: {
    flex: 1,
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: '600',
    textAlign: 'left',
  },
  phoneEditCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHIP_GAP,
    flexShrink: 0,
  },

  // Tablet — dense strip (one shared 32px band; label beside value)
  tabletPanel: {
    marginHorizontal: 16,
    marginBottom: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    minHeight: 32,
    gap: 12,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
    height: 32,
  },
  factionTitleBox: {
    // Fixed slot for GOOD / EVIL so faction swaps don't reflow the strip.
    width: 52,
    height: 32,
    justifyContent: 'center',
  },
  statsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexShrink: 1,
    height: 32,
  },
  flexSpace: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 8,
  },
  factionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    lineHeight: 16,
    includeFontPadding: false,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHIP_GAP,
    flexShrink: 0,
    height: 32,
  },
  stripStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
  },
  stripStatLabel: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '600',
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  stripStatValue: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center',
    // ~3 tabular digits; fixed so counters don't shove neighbors around.
    minWidth: 28,
    textAlign: 'center',
  },
});
