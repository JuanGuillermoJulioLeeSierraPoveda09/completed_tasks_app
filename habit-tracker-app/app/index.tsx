import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { StyleSheet, View, Alert, AppState } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useHabitsStore, formatDateKey, parseDateKey, getDayProgress as dayProgress, computeStreakStats, type HabitDraft, type Habit } from '../habitsStore';
import { ensureReminderChannel, shouldShowNotificationPrompt, snoozeNotificationPrompt, requestNotificationPermission, cancelHabitReminders, rescheduleAllReminders } from '../notifications';
import NotificationPermissionModal from '../src/components/NotificationPermissionModal';
import WeekStrip from '../src/components/WeekStrip';
import { triggerHaptic, triggerButtonHaptics } from '../src/utils/haptics';
import { type InfoMap, type DragContext } from '../src/utils/dragLayout';
import { getRelativeDay } from '../src/utils/relativeDay';
import HabitFormModal from '../src/components/HabitFormModal';
import MainHeader from '../src/components/MainHeader';
import BottomBar, { BOTTOM_BAR_SPACE } from '../src/components/BottomBar';
import HabitList from '../src/components/HabitList';
import StreaksModal from '../src/components/StreaksModal';
import RelapseModal from '../src/components/RelapseModal';
import DailyCheckInModal from '../src/components/DailyCheckInModal';
import { getPendingQuitHabits, getYesterdayKey } from '../src/utils/checkIn';
import { toLocaleTag, capitalize } from '../src/utils/locale';
import { useSettingsStore } from '../src/stores/settingsStore';
import { getDayColumn, getDateAt, getWeekOffset, rotateWeekDays } from '../src/utils/week';
import { useTodayKey } from '../src/hooks/useTodayKey';
import { useTheme } from '../src/theme/useTheme';
import type { ThemeColors } from '../src/theme/colors';
import { saveHabitDraft } from '../src/utils/saveHabit';

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const currentLocale = toLocaleTag(i18n.language);
  const WEEK_DAYS = useMemo(() => [t('sunday'), t('monday'), t('tuesday'), t('wednesday'), t('thursday'), t('friday'), t('saturday')], [t]);
  const weekStartsOn = useSettingsStore((s) => s.weekStartsOn);
  const todayKey = useTodayKey();
  const WEEK_LABELS = useMemo(() => rotateWeekDays(WEEK_DAYS, weekStartsOn), [WEEK_DAYS, weekStartsOn]);
  const dragInfo = useSharedValue<InfoMap>({});
  const dragId = useSharedValue('');
  const dragTo = useSharedValue(-1);
  const dragCommitting = useSharedValue(false);
  const dragCtx = useMemo<DragContext>(
    () => ({ info: dragInfo, dragId, dragTo, committing: dragCommitting }),
    []
  );
  const habits = useHabitsStore((s) => s.habits);
  const habitLogs = useHabitsStore((s) => s.habitLogs);
  const relapseLogs = useHabitsStore((s) => s.relapseLogs);
  const toggleCompletion = useHabitsStore((s) => s.toggleCompletion);
  const confirmCleanInStore = useHabitsStore((s) => s.confirmClean);
  const confirmRelapseInStore = useHabitsStore((s) => s.confirmRelapse);
  const deleteHabit = useHabitsStore((s) => s.deleteHabit);
  const reorderHabit = useHabitsStore((s) => s.reorderHabit);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => getDayColumn(new Date(), weekStartsOn));
  const [isRelapseModalVisible, setIsRelapseModalVisible] = useState(false);
  const [isNotificationFlowDone, setIsNotificationFlowDone] = useState(false);
  const [checkInHabits, setCheckInHabits] = useState<Habit[]>([]);
  const [relapsingHabitId, setRelapsingHabitId] = useState<string | null>(null);
  const [isNotificationPromptVisible, setIsNotificationPromptVisible] = useState(false);


  useEffect(() => {
    let promptTimer: ReturnType<typeof setTimeout> | undefined;
    ensureReminderChannel();
    shouldShowNotificationPrompt().then((show) => {
      if (show) promptTimer = setTimeout(() => setIsNotificationPromptVisible(true), 800);
      else setIsNotificationFlowDone(true);
    });
    return () => clearTimeout(promptTimer);
  }, []);

  useEffect(() => {
    rescheduleAllReminders(useHabitsStore.getState().habits);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') rescheduleAllReminders(useHabitsStore.getState().habits);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!isNotificationFlowDone) return;

    const { habits, habitLogs, relapseLogs, lastCheckInKey, setLastCheckIn } = useHabitsStore.getState();

    if (lastCheckInKey === undefined) {
      setLastCheckIn(todayKey);
      return;
    }
    if (lastCheckInKey === todayKey) return;

    const pending = getPendingQuitHabits(habits, habitLogs, relapseLogs, todayKey);
    if (pending.length === 0) {
      setLastCheckIn(todayKey);
      return;
    }
    setCheckInHabits(pending);
  }, [isNotificationFlowDone, todayKey]);

  const handleEnableNotifications = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsNotificationPromptVisible(false);
    const granted = await requestNotificationPermission();
    if (granted) rescheduleAllReminders(useHabitsStore.getState().habits);
    else snoozeNotificationPrompt();
    setIsNotificationFlowDone(true);
  }, []);

  const handleNotificationPromptLater = useCallback(() => {
    snoozeNotificationPrompt();
    setIsNotificationPromptVisible(false);
    setIsNotificationFlowDone(true);
  }, []);

  const handleCheckInConfirm = useCallback((cleanIds: string[], relapsedIds: string[]) => {
    const yesterdayKey = getYesterdayKey(todayKey);
    cleanIds.forEach((id) => confirmCleanInStore(id, yesterdayKey));
    relapsedIds.forEach((id) => confirmRelapseInStore(id, yesterdayKey));
    useHabitsStore.getState().setLastCheckIn(todayKey);
    setCheckInHabits([]);
  }, [todayKey, confirmCleanInStore, confirmRelapseInStore]);

  // Temporary testing tool: "Me" wipes the history of every habit (completions and
  // relapses) after a confirmation. The habits themselves are kept.
  const handleMePress = useCallback(() => {
    Alert.alert(t('clearHistoryTitle'), t('clearHistoryBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('clearHistoryConfirm'),
        style: 'destructive',
        onPress: () => {
          useHabitsStore.getState().clearHistory();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    ]);
  }, [t]);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isStreaksModalVisible, setIsStreaksModalVisible] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeMenuHabitId, setActiveMenuHabitId] = useState<string | null>(null);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [formSession, setFormSession] = useState(0);

  const activeDate = useMemo(
    () => getDateAt(weekOffset, selectedDayIndex, weekStartsOn),
    [weekOffset, selectedDayIndex, weekStartsOn]
  );

  const prevWeekStartsOn = useRef(weekStartsOn);
  useEffect(() => {
    const previous = prevWeekStartsOn.current;
    if (previous === weekStartsOn) return;
    prevWeekStartsOn.current = weekStartsOn;
    const date = getDateAt(weekOffset, selectedDayIndex, previous);
    setWeekOffset(getWeekOffset(date, weekStartsOn));
    setSelectedDayIndex(getDayColumn(date, weekStartsOn));
  }, [weekStartsOn]);

  const activeDateKey = useMemo(() => formatDateKey(activeDate), [activeDate]);

  const prevTodayKey = useRef(todayKey);
  useEffect(() => {
    const previous = prevTodayKey.current;
    if (previous === todayKey) return;
    prevTodayKey.current = todayKey;
    const wasViewingToday = activeDateKey === previous;
    const date = parseDateKey(wasViewingToday ? todayKey : activeDateKey);
    setWeekOffset(getWeekOffset(date, weekStartsOn));
    setSelectedDayIndex(getDayColumn(date, weekStartsOn));
  }, [todayKey]);

  const headerDateText = useMemo(() => {
    const relativeDay = getRelativeDay(activeDate);
    if (relativeDay) return t(relativeDay);
    const dayName = capitalize(activeDate.toLocaleDateString(currentLocale, { weekday: 'long' }), currentLocale);
    const monthName = capitalize(activeDate.toLocaleDateString(currentLocale, { month: 'short' }), currentLocale);
    return `${dayName} ${monthName} ${activeDate.getDate()}`;
  }, [activeDate, currentLocale, t, todayKey]);

  const handleHeaderDatePress = useCallback(() => {
    const activeStr = formatDateKey(activeDate);
    setActiveMenuHabitId(null);
    if (activeStr !== todayKey) {
      setWeekOffset(0);
      setSelectedDayIndex(getDayColumn(parseDateKey(todayKey), weekStartsOn));
    } else {
      setIsStreaksModalVisible(true);
    }
  }, [activeDate, todayKey, weekStartsOn]);

  const getDayProgress = useCallback(
    (date: Date) => dayProgress(habits, habitLogs, relapseLogs, date, todayKey),
    [habits, habitLogs, relapseLogs, todayKey]
  );
  const activeDateKeyRef = useRef(activeDateKey);
  activeDateKeyRef.current = activeDateKey;

  const handleToggle = useCallback(
    (habitId: string) => toggleCompletion(habitId, activeDateKeyRef.current),
    [toggleCompletion]
  );

  const handleRelapse = useCallback((habitId: string) => {
    setRelapsingHabitId(habitId);
    setIsRelapseModalVisible(true);
  }, []);

  const confirmRelapse = useCallback(() => {
    if (relapsingHabitId) {
      confirmRelapseInStore(relapsingHabitId, activeDateKey);
    }
    setIsRelapseModalVisible(false);
    setRelapsingHabitId(null);
  }, [relapsingHabitId, activeDateKey, confirmRelapseInStore]);

  const cancelRelapse = useCallback(() => {
    setIsRelapseModalVisible(false);
    setRelapsingHabitId(null);
  }, []);

  const handleToggleMenu = useCallback((habitId: string) => {
    setActiveMenuHabitId((prev) => (prev === habitId ? null : habitId));
  }, []);

  const handleLongPress = useCallback(() => {
    setIsEditMode(true);
    triggerHaptic();
  }, []);

  const handleDragCancel = useCallback(() => {
    setIsEditMode(false);
  }, []);

  const groupOrdersRef = useRef<Record<string, string[]>>({});
  const handleGroupIds = useCallback((groupKey: string, ids: string[]) => {
    groupOrdersRef.current[groupKey] = ids;
  }, []);

  const handleReorder = useCallback(
    (habitId: string, toIndex: number, groupKey: string) => {
      setIsEditMode(false);
      setActiveMenuHabitId(null);
      reorderHabit(habitId, toIndex, groupOrdersRef.current[groupKey] ?? []);
    },
    [reorderHabit]
  );

  const handleDeleteHabit = useCallback(
    (habitId: string) => {
      deleteHabit(habitId);
      cancelHabitReminders(habitId);
      setActiveMenuHabitId(null);
    },
    [deleteHabit]
  );

  const openCreateForm = useCallback(() => {
    setEditingHabitId(null);
    setActiveMenuHabitId(null);
    setFormSession((n) => n + 1);
    setIsModalVisible(true);
    triggerButtonHaptics();
  }, []);

  const handleStartEdit = useCallback((habitId: string) => {
    if (useHabitsStore.getState().habits.some((h) => h.id === habitId)) {
      setEditingHabitId(habitId);
      setFormSession((n) => n + 1);
      setIsModalVisible(true);
    }
    setActiveMenuHabitId(null);
  }, []);

  const isOpeningDetailRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      isOpeningDetailRef.current = false;
    }, [])
  );

  const handleOpenHabit = useCallback((habit: Habit) => {
    if (isEditMode) return;
    if (activeMenuHabitId !== null) {
      setActiveMenuHabitId(null);
      return;
    }
    if (habit.type === 'Task') {
      handleStartEdit(habit.id);
      return;
    }
    if (isOpeningDetailRef.current) return;
    isOpeningDetailRef.current = true;
    router.push(`/habit/${habit.id}`);
  }, [isEditMode, activeMenuHabitId, handleStartEdit, router]);

  const handleUncheck = useCallback((habitId: string) => {
    handleToggle(habitId);
    setActiveMenuHabitId(null);
  }, [ handleToggle]);

  const handleCloseForm = useCallback(() => {
    setIsModalVisible(false);
    setEditingHabitId(null);
  }, []);

  const handleSaveHabit = useCallback(
    (draft: HabitDraft) => {
      saveHabitDraft(draft, activeDateKey, editingHabitId);
      setIsModalVisible(false);
      setEditingHabitId(null);
      setActiveMenuHabitId(null);
    },
    [editingHabitId, activeDateKey]
  );

  const handleSelectWeekDay = useCallback((index: number) => {
    setSelectedDayIndex(index);
    setActiveMenuHabitId(null);
  }, []);

  const streakStats = useMemo(() => computeStreakStats(habits, habitLogs, relapseLogs, todayKey),[habits, habitLogs, relapseLogs, todayKey]);

  const handleSelectedCalendarDay = useCallback((targetDate: Date) => {
    setSelectedDayIndex(getDayColumn(targetDate, weekStartsOn));
    setWeekOffset(getWeekOffset(targetDate, weekStartsOn));
    setIsStreaksModalVisible(false);
    setActiveMenuHabitId(null);
  }, [weekStartsOn]);

  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  useEffect(() => {
    if (!dateParam) return;
    handleSelectedCalendarDay(parseDateKey(dateParam));
    router.setParams({ date: undefined });
  }, [dateParam, handleSelectedCalendarDay, router]);

  const handleStreakPress = useCallback(() => {
    setIsStreaksModalVisible(true);
    setActiveMenuHabitId(null);
  }, []);

  const handleCloseStreaks = useCallback(() => setIsStreaksModalVisible(false), []);

  const handleSettingsPress = useCallback(() => {
    setActiveMenuHabitId(null);
    router.push('/settings');
  }, [router]);

  // The header streak counts days where at least one habit was logged (done),
  // not only perfect days.
  const isTodayLogged = useMemo(
    () => getDayProgress(parseDateKey(todayKey)).done > 0,
    [getDayProgress, todayKey]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={{ flex: 1 }}>
        <MainHeader
          dateText={headerDateText}
          isTodayLogged={isTodayLogged}
          streak={streakStats.loggedCurrent}
          onDatePress={handleHeaderDatePress}
          onStreakPress={handleStreakPress}
          onSettingsPress={handleSettingsPress}
        />
        <ScrollView
          style={styles.mainContent}
          contentContainerStyle={{ paddingBottom: BOTTOM_BAR_SPACE + insets.bottom }}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => activeMenuHabitId && setActiveMenuHabitId(null)}>
          <View style={styles.calendarShadowBox}>
            <View style={styles.calendarContainer}>
              <WeekStrip
                weekOffset={weekOffset}
                weekStartsOn={weekStartsOn}
                selectedDayIndex={selectedDayIndex}
                weekDayLabels={WEEK_LABELS}
                todayKey={todayKey}
                getDayProgress={getDayProgress}
                onChangeWeek={setWeekOffset}
                onSelectDay={handleSelectWeekDay}
              />
            </View>
          </View>

          <HabitList
            activeDate={activeDate}
            activeDateKey={activeDateKey}
            todayKey={todayKey}
            activeMenuHabitId={activeMenuHabitId}
            isEditMode={isEditMode}
            dragCtx={dragCtx}
            handleToggle={handleToggle}
            handleRelapse={handleRelapse}
            handleLongPress={handleLongPress}
            handleReorder={handleReorder}
            handleDragCancel={handleDragCancel}
            handleToggleMenu={handleToggleMenu}
            handleStartEdit={handleStartEdit}
            handleDeleteHabit={handleDeleteHabit}
            handleOpenHabit={handleOpenHabit}
            handleUncheck={handleUncheck}
            handleGroupIds={handleGroupIds}
            openCreateForm={openCreateForm}
          />
        </ScrollView>

        <BottomBar
          onCreate={openCreateForm}
          onMe={handleMePress}
        />
      </View>
      <HabitFormModal
        visible={isModalVisible}
        sessionKey={formSession}
        habit={editingHabitId ? habits.find((h) => h.id === editingHabitId) : undefined}
        onClose={handleCloseForm}
        onSave={handleSaveHabit}
      />

      <StreaksModal
        visible={isStreaksModalVisible}
        stats={streakStats}
        weekDayLabels={WEEK_LABELS}
        weekStartsOn={weekStartsOn}
        locale={currentLocale}
        todayKey={todayKey}
        getDayProgress={getDayProgress}
        onSelectDate={handleSelectedCalendarDay}
        onClose={handleCloseStreaks}
      />

      <RelapseModal
        visible={isRelapseModalVisible}
        onCancel={cancelRelapse}
        onConfirm={confirmRelapse}
      />

      <NotificationPermissionModal
        visible={isNotificationPromptVisible}
        onEnable={handleEnableNotifications}
        onLater={handleNotificationPromptLater}
      />

      <DailyCheckInModal
        visible={checkInHabits.length > 0}
        habits={checkInHabits}
        onConfirm={handleCheckInConfirm}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    mainContent: { flex: 1 },
    calendarContainer: {
      paddingVertical: 4,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: colors.surface,
    },
    calendarShadowBox: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      marginTop: 6,
      marginBottom: 16,
      shadowColor: colors.shadow,
      shadowOffset: {
        width: 0,
        height: 0,
      },
      shadowOpacity: 0.05,
      shadowRadius: 16,
      elevation: 3,
    },
  });