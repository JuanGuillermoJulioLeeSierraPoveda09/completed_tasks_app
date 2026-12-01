import { parseDateKey, formatDateKey, getHabitsForDate, type Habit, type RelapseLogs, type UncheckedLogs } from "../../habitsStore";

export const getYesterdayKey = (todayKey: string): string => {
    const date = parseDateKey(todayKey);
    date.setDate(date.getDate() - 1);
    return formatDateKey(date);
}

export const getPendingQuitHabits = (
    habits: Habit[],
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): Habit[] => {
    const yesterdayKey = getYesterdayKey(todayKey);
    const scheduled = getHabitsForDate(habits, parseDateKey(yesterdayKey));
    const relapsedYesterday = relapseLogs[yesterdayKey] || [];
    const uncheckedYesterday = uncheckedLogs[yesterdayKey] || [];

    return scheduled.filter((habit) =>
        habit.type === 'Quit a habit' &&
        !relapsedYesterday.includes(habit.id) &&
        !uncheckedYesterday.includes(habit.id)
    );
}
