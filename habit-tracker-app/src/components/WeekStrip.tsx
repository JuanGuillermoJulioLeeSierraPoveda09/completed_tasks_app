import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { formatDateKey } from '../../habitsStore';
import type { WeekStart } from '../stores/settingsStore';
import { getDateAt } from '../utils/week';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

import { FONTS } from '../../fonts';
const HORIZONTAL_PADDING = 8;
const WEEKS_EACH_SIDE = 520;
const CENTER_INDEX = WEEKS_EACH_SIDE;
const WEEK_OFFSETS = Array.from({ length: WEEKS_EACH_SIDE * 2 + 1 }, (_, i) => i - WEEKS_EACH_SIDE);
const SPRING = { damping: 20, stiffness: 220, mass: 0.6 };

type DayProgress = { total: number; done: number };

const getWeekDates = (weekOffset: number, weekStartsOn: WeekStart) =>
  Array.from({ length: 7 }, (_, i) => getDateAt(weekOffset, i, weekStartsOn));

const statusColor = ({ total, done }: DayProgress, colors: ThemeColors) => {
  if (total === 0) return 'transparent';
  if (done >= total) return colors.success;
  if (done > 0) return colors.warning;
  return colors.inactive;
};

interface WeekPageProps {
  weekOffset: number;
  weekStartsOn: WeekStart;
  width: number;
  columnWidth: number;
  todayKey: string;
  getDayProgress: (date: Date) => DayProgress;
  onSelectDay: (index: number) => void;
}

const WeekPage = memo(({ weekOffset, weekStartsOn, width, columnWidth, todayKey, getDayProgress, onSelectDay }: WeekPageProps) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const dates = getWeekDates(weekOffset, weekStartsOn);

  return (
    <View style={[styles.weekPage, { width }]}>
      {dates.map((date, index) => {
        const dateKey = formatDateKey(date);
        const isToday = dateKey === todayKey;
        const isFuture = dateKey > todayKey;
        return (
          <Pressable
            key={dateKey}
            style={[styles.dayCell, { width: columnWidth }]}
            onPress={() => onSelectDay(index)}
            hitSlop={4}
          >
            <Text style={[styles.dateNumber, isFuture && styles.dateNumberFuture, isToday && styles.dateNumberToday]}>
              {date.getDate()}
            </Text>
            <View
              style={[styles.statusDot, { backgroundColor: isFuture ? 'transparent' : statusColor(getDayProgress(date), colors) }]}
            />
          </Pressable>
        );
      })}
    </View>
  );
});

interface WeekStripProps {
  weekOffset: number;
  weekStartsOn: WeekStart;
  selectedDayIndex: number;
  weekDayLabels: string[];
  todayKey: string;
  getDayProgress: (date: Date) => DayProgress;
  onChangeWeek: (weekOffset: number) => void;
  onSelectDay: (index: number) => void;
}

function WeekStrip({
  weekOffset,
  weekStartsOn,
  selectedDayIndex,
  weekDayLabels,
  todayKey,
  getDayProgress,
  onChangeWeek,
  onSelectDay,
}: WeekStripProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(0);
  const listRef = useRef<FlatList<number>>(null);
  const visibleOffset = useRef(weekOffset);
  const columnWidth = width > 0 ? (width - HORIZONTAL_PADDING * 2) / 7 : 0;

  const indicatorX = useSharedValue(0);
  useEffect(() => {
    if (columnWidth === 0) return;
    indicatorX.value = withSpring(HORIZONTAL_PADDING + selectedDayIndex * columnWidth, SPRING);
  }, [selectedDayIndex, columnWidth]);
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: indicatorX.value }] }));

  // Bumping this key mounts the list again, already placed on the current week.
  const [listKey, setListKey] = useState(0);

  useEffect(() => {
    if (width === 0 || weekOffset === visibleOffset.current) return;
    const jump = Math.abs(weekOffset - visibleOffset.current);
    visibleOffset.current = weekOffset;
    if (jump <= 4) {
      listRef.current?.scrollToIndex({ index: CENTER_INDEX + weekOffset, animated: true });
    } else {
      // A long jump without animation doesn't fire a scroll event on Android, so the
      // list never renders the new week until the user touches the screen.
      setListKey((key) => key + 1);
    }
  }, [weekOffset, width]);

  const handleLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    const offset = index - CENTER_INDEX;
    if (offset === visibleOffset.current) return;
    visibleOffset.current = offset;
    Haptics.selectionAsync();
    onChangeWeek(offset);
  };

  const selectedDayRef = useRef(selectedDayIndex);
  selectedDayRef.current = selectedDayIndex;

  const handleSelectDay = useCallback(
    (index: number) => {
      if (index !== selectedDayRef.current) Haptics.selectionAsync();
      onSelectDay(index);
    },
    [onSelectDay]
  );

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {columnWidth > 0 && (
        <>
          <Animated.View pointerEvents="none" style={[styles.columnHighlight, { width: columnWidth }, indicatorStyle]} />
          <Animated.View pointerEvents="none" style={[styles.letterIndicatorTrack, { width: columnWidth }, indicatorStyle]}>
            <View style={styles.letterIndicator} />
          </Animated.View>
        </>
      )}

      <View style={styles.lettersRow}>
        {weekDayLabels.map((label, index) => (
          <Pressable
            key={index}
            style={[styles.letterCell, { width: columnWidth || undefined }]}
            onPress={() => handleSelectDay(index)}
            hitSlop={4}
          >
            <Text style={[styles.letterText, index === selectedDayIndex && styles.letterTextSelected]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {width > 0 && (
        <FlatList
          key={listKey}
          ref={listRef}
          data={WEEK_OFFSETS}
          horizontal
          pagingEnabled
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={CENTER_INDEX + weekOffset}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          keyExtractor={(item) => String(item)}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          onMomentumScrollEnd={handleMomentumEnd}
          renderItem={({ item }) => (
            <WeekPage
              weekOffset={item}
              weekStartsOn={weekStartsOn}
              width={width}
              columnWidth={columnWidth}
              todayKey={todayKey}
              getDayProgress={getDayProgress}
              onSelectDay={handleSelectDay}
            />
          )}
        />
      )}
    </View>
  );
}
export default memo(WeekStrip);

const LETTER_SIZE = 30;
const LETTERS_ROW_TOP = 10;

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      paddingBottom: 8,
    },
    columnHighlight: {
      position: 'absolute',
      top: 4,
      bottom: 2,
      left: 0,
      borderRadius: 16,
      backgroundColor: colors.fill,
    },
    letterIndicatorTrack: {
      position: 'absolute',
      top: LETTERS_ROW_TOP,
      left: 0,
      height: LETTER_SIZE,
      alignItems: 'center',
    },
    letterIndicator: {
      width: LETTER_SIZE,
      height: LETTER_SIZE,
      borderRadius: LETTER_SIZE / 2,
      backgroundColor: colors.inverse,
    },
    lettersRow: {
      flexDirection: 'row',
      paddingHorizontal: HORIZONTAL_PADDING,
      marginTop: LETTERS_ROW_TOP,
      marginBottom: 6,
    },
    letterCell: {
      height: LETTER_SIZE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letterText: {
      fontSize: 13,
      fontFamily: FONTS.bold,
      color: colors.textSecondary,
    },
    letterTextSelected: {
      color: colors.onInverse,
    },
    weekPage: {
      flexDirection: 'row',
      paddingHorizontal: HORIZONTAL_PADDING,
    },
    dayCell: {
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateNumber: {
      fontSize: 16,
      fontFamily: FONTS.semiBold,
      color: colors.text,
    },
    dateNumberFuture: {
      color: colors.textMuted,
    },
    dateNumberToday: {
      color: colors.primary,
      fontFamily: FONTS.extraBold,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      marginTop: 5,
    },
  });