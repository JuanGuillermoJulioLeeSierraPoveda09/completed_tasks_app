import React, { useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Pressable } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useHabitsStore, getHabitsForDate as habitsForDate, isHabitDone, getQuitQuoteIndex, type Habit } from '../../habitsStore';
import { getCurrentStreak } from '../utils/habitStats';
import { FONTS } from '../../fonts';
import { type DragContext } from '../utils/dragLayout';
import SwipeableHabitCard from './SwipeableHabitCard';
import CompletedHabitCard from './CompletedHabitCard';
import PendingGroupList from './PendingGroupList';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';
import { QUIT_QUOTE_KEYS } from '../constants/quitQuotes';

const HabitList = React.memo<{
  activeDate: Date;
  activeDateKey: string;
  todayKey: string;
  activeMenuHabitId: string | null;
  isEditMode: boolean;
  dragCtx: DragContext;
  handleToggle: (habitId: string) => void;
  handleRelapse: (habitId: string) => void;
  handleLongPress: () => void;
  handleReorder: (habitId: string, toIndex: number, groupKey: string) => void;
  handleDragCancel: () => void;
  handleToggleMenu: (habitId: string) => void;
  handleStartEdit: (habitId: string) => void;
  handleDeleteHabit: (habitId: string) => void;
  handleOpenHabit: (habit: Habit) => void;
  handleUncheck: (habitId: string) => void;
  handleGroupIds: (groupKey: string, ids: string[]) => void;
  openCreateForm: () => void;
}>(({
  activeDate,
  activeDateKey,
  todayKey,
  activeMenuHabitId,
  isEditMode,
  dragCtx,
  handleToggle,
  handleRelapse,
  handleLongPress,
  handleReorder,
  handleDragCancel,
  handleToggleMenu,
  handleStartEdit,
  handleDeleteHabit,
  handleOpenHabit,
  handleUncheck,
  handleGroupIds,
  openCreateForm,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const habits = useHabitsStore((s) => s.habits);
  const habitLogs = useHabitsStore((s) => s.habitLogs);
  const relapseLogs = useHabitsStore((s) => s.relapseLogs);
  const visibleHabits = useMemo(() => habitsForDate(habits, activeDate), [habits, activeDate]);
  const getQuitStreak = (habit: Habit) => getCurrentStreak(habit, habitLogs, relapseLogs, todayKey, activeDateKey);

  const getDisplayDescription = (habit: Habit) => {
    const quoteIndex = getQuitQuoteIndex(habit, activeDateKey);
    return quoteIndex === null ? habit.description : t(QUIT_QUOTE_KEYS[quoteIndex]);
  };

  return (
    <View style={styles.habitsSection}>
      {isEditMode && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.editModeOverlay} />
      )}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{t('yourHabits')}</Text>
      </View>

      {visibleHabits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{t('youDontHaveAnyHabitsYet')}</Text>
          <Text style={styles.emptySubtext}>{t('createOneToStartTracking')}</Text>
        </View>
      ) : (
        (() => {
          const isHabitCompleted = (h: Habit) =>
            isHabitDone(h, activeDateKey, habitLogs, relapseLogs);
          const relapsedIds = relapseLogs[activeDateKey] || [];
          const sortedHabits = [...visibleHabits].sort((a, b) => (a.order || 0) - (b.order || 0));
          const relapsedHabits = sortedHabits.filter(h => relapsedIds.includes(h.id));
          const activeHabits = sortedHabits.filter(h => !relapsedIds.includes(h.id));
          const renderGroup = (title: string | null, groupHabits: Habit[]) => {
            if (groupHabits.length === 0) return null;
            const pending = groupHabits.filter(h => !isHabitCompleted(h));
            const completed = groupHabits.filter(h => isHabitCompleted(h));
            const hasActiveMenu = groupHabits.some(h => h.id === activeMenuHabitId);
            const pendingHasMenu = pending.some(h => h.id === activeMenuHabitId);
            const completedHasMenu = completed.some(h => h.id === activeMenuHabitId);

            return (
              <Animated.View
                key={title || 'no-time'}
                style={hasActiveMenu ? { zIndex: 100, elevation: 3 } : { zIndex: 10, elevation: 1 }}
              >
                {title && (
                  <View style={styles.timeOfDayHeaderRow}>
                    <Text style={styles.timeOfDayHeader}>{title.toUpperCase()}</Text>
                    <Text style={styles.timeOfDayCount}>{completed.length}/{groupHabits.length}</Text>
                  </View>
                )}
                {pending.length > 0 && (
                  <PendingGroupList
                    groupKey={title || 'no-time'}
                    ids={pending.map(h => h.id)}
                    version={habits}
                    raised={pendingHasMenu}
                    drag={dragCtx}
                    onIdsChange={handleGroupIds}
                  >
                    {pending.map((habit, index) => (
                      <SwipeableHabitCard
                        key={`pending-${habit.id}`}
                        habit={habit}
                        isCompleted={false}
                        isFailed={false}
                        onToggle={handleToggle}
                        onRelapse={activeDateKey > todayKey ? undefined : handleRelapse}
                        displayDescription={getDisplayDescription(habit)}
                        streak={habit.type === 'Quit a habit' ? getQuitStreak(habit) : undefined}
                        isEditMode={isEditMode}
                        onLongPress={handleLongPress}
                        onReorder={handleReorder}
                        onDragCancel={handleDragCancel}
                        isMenuOpen={activeMenuHabitId === habit.id}
                        onToggleMenu={handleToggleMenu}
                        onEdit={handleStartEdit}
                        onDelete={handleDeleteHabit}
                        onOpen={handleOpenHabit}
                        index={index}
                        positioned
                        groupKey={title || 'no-time'}
                        drag={dragCtx}
                      />
                    ))}
                  </PendingGroupList>
                )}

                {completed.length > 0 && (
                  <View style={{ marginTop: pending.length > 0 ? 10 : 0, zIndex: completedHasMenu ? 6 : 0 }}>
                    {completed.map((habit) => (
                      <Pressable
                        key={`completed-${habit.id}`}
                        onPress={() => handleOpenHabit(habit)}
                        style={({ pressed }) => ({ 
                          zIndex: activeMenuHabitId === habit.id ? 10 : 0, 
                          opacity: pressed ? 0.8 : 1,
                        })  }
                      >
                        <CompletedHabitCard
                          habit={habit}
                          displayDescription={getDisplayDescription(habit)}
                          streak={habit.type === 'Quit a habit' ? getQuitStreak(habit) : undefined}
                          isMenuOpen={activeMenuHabitId === habit.id}
                          onToggleMenu={handleToggleMenu}
                          onEdit={handleStartEdit}
                          onDelete={handleDeleteHabit}
                          onUncheck={handleUncheck}
                        />
                      </Pressable>
                    ))}
                  </View>
                )}
              </Animated.View>
            );
          };

          const noTimeHabits = activeHabits.filter(h => !h.timeOfDay || h.type === 'Quit a habit');
          const morningHabits = activeHabits.filter(h => h.timeOfDay === 'Morning' && h.type !== 'Quit a habit');
          const afternoonHabits = activeHabits.filter(h => h.timeOfDay === 'Afternoon' && h.type !== 'Quit a habit');
          const eveningHabits = activeHabits.filter(h => h.timeOfDay === 'Evening' && h.type !== 'Quit a habit');

          return (
            <View>
              {relapsedHabits.map((relapsedHabit) => (
                <SwipeableHabitCard
                  key={`relapsed-${relapsedHabit.id}`}
                  habit={relapsedHabit}
                  isCompleted={false}
                  isFailed={true}
                  onToggle={handleToggle}
                  onOpen={handleOpenHabit}
                  displayDescription={getDisplayDescription(relapsedHabit)}
                  drag={dragCtx}
                />
              ))}
              {renderGroup(null, noTimeHabits)}
              {renderGroup(t('morning') || 'Mañana', morningHabits)}
              {renderGroup(t('afternoon') || 'Tarde', afternoonHabits)}
              {renderGroup(t('evening') || 'Noche', eveningHabits)}
            </View>
          );
        })()
      )}
      <TouchableOpacity style={styles.createHabitButton} onPress={openCreateForm}>
        <Ionicons name="add" size={22} color={colors.onPrimary} />
      </TouchableOpacity>
    </View>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    habitsSection: { paddingHorizontal: 16 },
    sectionTitle: { fontSize: 18, fontFamily: FONTS.bold, color: colors.text, marginBottom: 12 },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    editModeOverlay: {
      position: 'absolute',
      top: -2000,
      bottom: -2000,
      left: -1000,
      right: -1000,
      zIndex: 0,
      elevation: 0
    },
    emptyContainer: {
      alignItems: 'center',
      paddingVertical: 24,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 10,
    },
    emptyText: { color: colors.textSecondary, fontFamily: FONTS.semiBold, fontSize: 14 },
    emptySubtext: { color: colors.textMuted, fontSize: 12, fontFamily: FONTS.regular, marginTop: 4 },
    createHabitButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 12,
      borderRadius: 22,
      backgroundColor: colors.primary,
      marginTop: 8,
      marginBottom: 16,
      gap: 8,
    },
    timeOfDayHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 16,
      marginBottom: 8,
      paddingHorizontal: 4,
    },
    timeOfDayHeader: {
      fontSize: 11,
      fontFamily: FONTS.bold,
      color: colors.textSecondary,
      letterSpacing: 0.8,
    },
    timeOfDayCount: {
      fontSize: 11,
      fontFamily: FONTS.bold,
      color: colors.textSecondary,
      fontVariant: ['tabular-nums'],
    },
  });

export default HabitList;