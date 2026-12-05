import React, { memo, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { formatDateKey, parseDateKey } from '../../habitsStore';
import type { WeekStart } from '../stores/settingsStore';
import { getDayColumn } from '../utils/week';
import { capitalize } from '../utils/locale';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

import { FONTS } from '../../fonts';
const MONTHS_EACH_SIDE = 240;
const CENTER_INDEX = MONTHS_EACH_SIDE;
const MONTH_OFFSETS = Array.from({ length: MONTHS_EACH_SIDE * 2 + 1 }, (_, i) => i - MONTHS_EACH_SIDE);
const DAYS_PER_ROW = 7;
const ROWS_PER_MONTH = 6;
const CELLS_PER_MONTH = DAYS_PER_ROW * ROWS_PER_MONTH;

type DayProgress = { total: number; done: number };

const monthStart = (monthOffset: number, todayKey: string) => {
  const today = parseDateKey(todayKey);
  return new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
};

const getMonthCells = (monthOffset: number, weekStartsOn: WeekStart, todayKey: string) => {
  const first = monthStart(monthOffset, todayKey);
  const month = first.getMonth();
  return Array.from({ length: CELLS_PER_MONTH }, (_, i) => {
    const date = new Date(first.getFullYear(), month, 1 - getDayColumn(first, weekStartsOn) + i);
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
  getDayProgress?: (date: Date) => DayProgress;
  getDayColor?: (date: Date) => string;
  onSelectDate?: (date: Date) => void;
}

const MonthPage = memo(({ monthOffset, weekStartsOn, width, cellWidth, todayKey, getDayProgress, getDayColor, onSelectDate }: MonthPageProps) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const cells = getMonthCells(monthOffset, weekStartsOn, todayKey);
  const gridHeight = useRef(0);

  const getDotColor = (date: Date, dateKey: string, isCurrentMonth: boolean) => {
    if (!isCurrentMonth) return 'transparent';
    if (getDayColor) return getDayColor(date);
    if (getDayProgress) return statusColor(getCachedProgress(getDayProgress, date, dateKey, todayKey), colors);
    return 'transparent';
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (!onSelectDate || gridHeight.current === 0 || cellWidth === 0) return;
    const { locationX, locationY } = e.nativeEvent;
    const column = Math.min(Math.max(Math.floor(locationX / cellWidth), 0), DAYS_PER_ROW - 1);
    const row = Math.min(Math.max(Math.floor(locationY / (gridHeight.current / ROWS_PER_MONTH)), 0), ROWS_PER_MONTH - 1);
    onSelectDate(cells[row * DAYS_PER_ROW + column].date);
  };

  return (
    <Pressable onPress={handlePress} onLayout={(e) => { gridHeight.current = e.nativeEvent.layout.height; }}>
      <View pointerEvents="none" style={[styles.monthGrid, { width }]}>
        {cells.map(({ date, isCurrentMonth }) => {
          const dateKey = formatDateKey(date);
          const isToday = dateKey === todayKey;
          return (
            <View key={dateKey} style={[styles.dayCell, { width: cellWidth }]}>
              <Text style={[styles.dayNumber, !isCurrentMonth && styles.dayNumberOutside, isToday && styles.dayNumberToday]}>
                {date.getDate()}
              </Text>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: getDotColor(date, dateKey, isCurrentMonth) },
                ]}
              />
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
  getDayProgress?: (date: Date) => DayProgress;
  getDayColor?: (date: Date) => string;
  onSelectDate?: (date: Date) => void;
}

function MonthCalendar({ weekDayLabels, weekStartsOn, locale, todayKey, getDayProgress, getDayColor, onSelectDate }: MonthCalendarProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [width, setWidth] = useState(0);
  const [visibleOffset, setVisibleOffset] = useState(0);
  const visibleOffsetRef = useRef(0);
  const listRef = useRef<FlatList<number>>(null);
  const cellWidth = width / 7;

  const title = capitalize(monthStart(visibleOffset, todayKey).toLocaleDateString(locale, { month: 'long', year: 'numeric' }), locale);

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
        <FlatList
          ref={listRef}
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
              getDayProgress={getDayProgress}
              getDayColor={getDayColor}
              onSelectDate={onSelectDate}
            />
          )}
        />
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
      textTransform: 'capitalize',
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
    dayCell: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
    },
    dayNumber: {
      color: colors.text,
      fontSize: 14,
      fontFamily: FONTS.semiBold,
    },
    dayNumberOutside: {
      color: colors.textMuted,
    },
    dayNumberToday: {
      color: colors.primary,
      fontFamily: FONTS.extraBold,
    },
    statusDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      marginTop: 3,
    },
  });