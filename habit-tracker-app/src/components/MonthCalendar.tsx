import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { formatDateKey, parseDateKey } from '../../habitsStore';
import type { WeekStart } from '../stores/settingsStore';
import { getDayColumn } from '../utils/week';
import { formatMonthYear } from '../utils/locale';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

import { FONTS } from '../../fonts';
const MONTHS_EACH_SIDE = 240;
const CENTER_INDEX = MONTHS_EACH_SIDE;
const MONTH_OFFSETS = Array.from({ length: MONTHS_EACH_SIDE * 2 + 1 }, (_, i) => i - MONTHS_EACH_SIDE);
const DAYS_PER_ROW = 7;
const MAX_ROWS = 6;
const ROW_HEIGHT = 46;
const STREAK_BAND_HEIGHT = 40;

type DayProgress = { total: number; done: number };

export type DayInfo = {
  dotColor: string;
  numberColor?: string;
  streak?: { joinLeft: boolean; joinRight: boolean; done: boolean; fullWeek: boolean; isCurrentEnd: boolean };
  streakPending?: boolean;
};

const monthStart = (monthOffset: number, todayKey: string) => {
  const today = parseDateKey(todayKey);
  return new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
};

const getMonthRows = (first: Date, weekStartsOn: WeekStart) => {
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Math.ceil((getDayColumn(first, weekStartsOn) + daysInMonth) / DAYS_PER_ROW);
};

const getMonthCells = (monthOffset: number, weekStartsOn: WeekStart, todayKey: string) => {
  const first = monthStart(monthOffset, todayKey);
  const month = first.getMonth();
  const firstColumn = getDayColumn(first, weekStartsOn);
  const rows = getMonthRows(first, weekStartsOn);
  return Array.from({ length: rows * DAYS_PER_ROW }, (_, i) => {
    const date = new Date(first.getFullYear(), month, 1 - firstColumn + i);
    return { date, isCurrentMonth: date.getMonth() === month };
  });
};

const statusColor = ({ total, done }: DayProgress, colors: ThemeColors) => {
  if (done === 0) return colors.inactive;
  return total > 0 && done >= total ? colors.success : colors.warning;
};
const progressCaches = new WeakMap<(date: Date) => DayProgress, Map<string, DayProgress>>();
const getCachedProgress = (getDayProgress: (date: Date) => DayProgress, date: Date, dateKey: string, todayKey: string) => {
  let cache = progressCaches.get(getDayProgress);
  if (!cache) {
    cache = new Map();
    progressCaches.set(getDayProgress, cache);
  }
  const key = `${todayKey}|${dateKey}`;
  let progress = cache.get(key);
  if (!progress) {
    progress = getDayProgress(date);
    cache.set(key, progress);
  }
  return progress;
};

interface MonthPageProps {
  monthOffset: number;
  weekStartsOn: WeekStart;
  width: number;
  cellWidth: number;
  todayKey: string;
  showDots: boolean;
  getDayProgress?: (date: Date) => DayProgress;
  getDayInfo?: (date: Date) => DayInfo;
  onSelectDate?: (date: Date) => void;
}

const MonthPage = memo(({ monthOffset, weekStartsOn, width, cellWidth, todayKey, showDots, getDayProgress, getDayInfo, onSelectDate }: MonthPageProps) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const cells = getMonthCells(monthOffset, weekStartsOn, todayKey);
  const rows = cells.length / DAYS_PER_ROW;

  const getInfo = (date: Date, dateKey: string, isCurrentMonth: boolean): DayInfo => {
    if (!isCurrentMonth) return { dotColor: 'transparent' };
    if (getDayInfo) return getDayInfo(date);
    if (getDayProgress) return { dotColor: statusColor(getCachedProgress(getDayProgress, date, dateKey, todayKey), colors) };
    return { dotColor: 'transparent' };
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (!onSelectDate || cellWidth === 0) return;
    const { locationX, locationY } = e.nativeEvent;
    const column = Math.min(Math.max(Math.floor(locationX / cellWidth), 0), DAYS_PER_ROW - 1);
    const row = Math.min(Math.max(Math.floor(locationY / ROW_HEIGHT), 0), rows - 1);
    onSelectDate(cells[row * DAYS_PER_ROW + column].date);
  };

  return (
    <Pressable onPress={handlePress} style={{ height: rows * ROW_HEIGHT }}>
      <View pointerEvents="none" style={[styles.monthGrid, { width }]}>
        {cells.map(({ date, isCurrentMonth }, index) => {
          const dateKey = formatDateKey(date);
          const isToday = dateKey === todayKey;
          const { dotColor, numberColor, streak, streakPending } = getInfo(date, dateKey, isCurrentMonth);

          const column = index % DAYS_PER_ROW;
          const joinLeft = !!streak?.joinLeft && column > 0 && cells[index - 1].isCurrentMonth;
          const joinRight = !!streak?.joinRight && column < DAYS_PER_ROW - 1 && cells[index + 1].isCurrentMonth;
          const streakNumberStyle = !streak
            ? null
            : streak.fullWeek
              ? (streak.done ? styles.dayNumberStreak : styles.dayNumberStreakRest)
              : (streak.done ? styles.dayNumberStreakPartial : styles.dayNumberStreakPartialRest);

          return (
            <View key={dateKey} style={[styles.dayCell, { width: cellWidth }]}>
              {streak && (
                <View
                  style={[
                    styles.streakBand,
                    !showDots && styles.streakBandNoDots,
                    !streak.fullWeek && styles.streakBandPartial,
                    joinLeft ? styles.streakJoinLeft : styles.streakEndLeft,
                    joinRight ? styles.streakJoinRight : styles.streakEndRight,
                  ]}
                />
              )}
              {streakPending && (
                <View style={[styles.streakPending, !showDots && styles.streakBandNoDots]} />
              )}
              {/* The end of the live streak shows a flame instead of its number;
                  the flame keeps the number's height so the row doesn't move. */}
              {streak?.isCurrentEnd ? (
                <View style={styles.streakFlame}>
                  <Ionicons name="flame" size={22} color={colors.warning} />
                </View>
              ) : (
                <Text
                  style={[
                    styles.dayNumber,
                    !isCurrentMonth && styles.dayNumberOutside,
                    isToday && styles.dayNumberToday,
                    streakNumberStyle,
                    numberColor ? { color: numberColor, fontFamily: FONTS.extraBold } : null,
                  ]}
                >
                  {date.getDate()}
                </Text>
              )}
              {showDots && (
                <View style={[styles.statusDot, { backgroundColor: streak ? 'transparent' : dotColor }]} />
              )}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
});

interface MonthCalendarProps {
  weekDayLabels: string[];
  weekStartsOn: WeekStart;
  locale: string;
  todayKey: string;
  showDots?: boolean;
  getDayProgress?: (date: Date) => DayProgress;
  getDayInfo?: (date: Date) => DayInfo;
  onSelectDate?: (date: Date) => void;
}

function MonthCalendar({ weekDayLabels, weekStartsOn, locale, todayKey, showDots = true, getDayProgress, getDayInfo, onSelectDate }: MonthCalendarProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(0);
  const [visibleOffset, setVisibleOffset] = useState(0);
  const visibleOffsetRef = useRef(0);
  const listRef = useRef<FlatList<number>>(null);
  const cellWidth = width / 7;

  const title = formatMonthYear(monthStart(visibleOffset, todayKey), locale);

  const visibleRows = getMonthRows(monthStart(visibleOffset, todayKey), weekStartsOn);
  const gridHeight = useSharedValue(visibleRows * ROW_HEIGHT);

  useEffect(() => {
    gridHeight.value = withTiming(visibleRows * ROW_HEIGHT, { duration: 200 });
  }, [visibleRows]);

  const gridClipStyle = useAnimatedStyle(() => ({ height: gridHeight.value }));

  const handleLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const goToMonth = (offset: number, animated: boolean) => {
    const clamped = Math.max(-MONTHS_EACH_SIDE, Math.min(MONTHS_EACH_SIDE, offset));
    listRef.current?.scrollToIndex({ index: CENTER_INDEX + clamped, animated });
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const offset = Math.round(e.nativeEvent.contentOffset.x / width) - CENTER_INDEX;
    if (offset === visibleOffsetRef.current) return;
    visibleOffsetRef.current = offset;
    setVisibleOffset(offset);
    Haptics.selectionAsync();
  };

  const handleTitlePress = () => {
    if (visibleOffsetRef.current === 0) return;
    goToMonth(0, Math.abs(visibleOffsetRef.current) <= 4);
  };

  return (
    <View>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goToMonth(visibleOffsetRef.current - 1, true)} style={styles.navButton}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleTitlePress}>
          <Text style={styles.title}>{title}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => goToMonth(visibleOffsetRef.current + 1, true)} style={styles.navButton}>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekDaysRow} onLayout={handleLayout}>
        {weekDayLabels.map((label, index) => (
          <View key={index} style={[styles.weekDayCell, { width: cellWidth || undefined }]}>
            <Text style={styles.weekDayText}>{label}</Text>
          </View>
        ))}
      </View>

      {width > 0 && (
        <Animated.View style={[styles.gridClip, gridClipStyle]}>
          <FlatList
            ref={listRef}
            style={styles.monthList}
            data={MONTH_OFFSETS}
            horizontal
            pagingEnabled
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={CENTER_INDEX}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            keyExtractor={(item) => String(item)}
            initialNumToRender={1}
            maxToRenderPerBatch={1}
            windowSize={3}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            renderItem={({ item }) => (
              <MonthPage
                monthOffset={item}
                weekStartsOn={weekStartsOn}
                width={width}
                cellWidth={cellWidth}
                todayKey={todayKey}
                showDots={showDots}
                getDayProgress={getDayProgress}
                getDayInfo={getDayInfo}
                onSelectDate={onSelectDate}
              />
            )}
          />
        </Animated.View>
      )}
    </View>
  );
}
export default memo(MonthCalendar);

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 25,
    },
    navButton: {
      padding: 6,
    },
    title: {
      fontSize: 16,
      fontFamily: FONTS.bold,
      color: colors.text,
    },
    weekDaysRow: {
      flexDirection: 'row',
      marginBottom: 6,
    },
    weekDayCell: {
      alignItems: 'center',
    },
    weekDayText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontFamily: FONTS.semiBold,
    },
    monthGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    gridClip: {
      overflow: 'hidden',
    },
    monthList: {
      height: MAX_ROWS * ROW_HEIGHT,
    },
    dayCell: {
      height: ROW_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakBand: {
      position: 'absolute',
      top: (ROW_HEIGHT - (20 + 3 + 8)) / 2 + 10 - STREAK_BAND_HEIGHT / 2,
      height: STREAK_BAND_HEIGHT,
      backgroundColor: colors.primary,
    },
    streakBandNoDots: {
      top: (ROW_HEIGHT - STREAK_BAND_HEIGHT) / 2,
    },
    streakBandPartial: {
      backgroundColor: colors.primarySoft,
    },
    // Today, still to do: a filled circle with a dashed green ring, the size of the band.
    streakPending: {
      position: 'absolute',
      top: (ROW_HEIGHT - (20 + 3 + 8)) / 2 + 10 - STREAK_BAND_HEIGHT / 2,
      left: '50%',
      marginLeft: -STREAK_BAND_HEIGHT / 2,
      width: STREAK_BAND_HEIGHT,
      height: STREAK_BAND_HEIGHT,
      borderRadius: STREAK_BAND_HEIGHT / 2,
      backgroundColor: colors.inactive,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: colors.primary,
    },
    // Takes the place of the day number (same 20 px height as its lineHeight).
    streakFlame: {
      height: 20,
      justifyContent: 'center',
      alignItems: 'center',
    },
    streakJoinLeft: {
      left: 0,
    },
    streakJoinRight: {
      right: 0,
    },
    streakEndLeft: {
      left: '50%',
      marginLeft: -(STREAK_BAND_HEIGHT / 2 + 1),
      borderTopLeftRadius: STREAK_BAND_HEIGHT / 2,
      borderBottomLeftRadius: STREAK_BAND_HEIGHT / 2,
    },
    streakEndRight: {
      right: '50%',
      marginRight: -(STREAK_BAND_HEIGHT / 2 + 1),
      borderTopRightRadius: STREAK_BAND_HEIGHT / 2,
      borderBottomRightRadius: STREAK_BAND_HEIGHT / 2,
    },
    dayNumber: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: FONTS.semiBold,
    },
    dayNumberStreak: {
      color: colors.onPrimary,
      fontFamily: FONTS.extraBold,
    },
    dayNumberStreakRest: {
      color: colors.onPrimary,
      opacity: 0.75,
    },
    dayNumberStreakPartial: {
      color: colors.primary,
      fontFamily: FONTS.extraBold,
    },
    dayNumberStreakPartialRest: {
      color: colors.primary,
      opacity: 0.75,
    },
    dayNumberOutside: {
      color: colors.textMuted,
    },
    dayNumberToday: {
      color: colors.primary,
      fontFamily: FONTS.extraBold,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginTop: 3,
    },
  });