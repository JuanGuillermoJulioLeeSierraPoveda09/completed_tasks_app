import { parseDateKey, shiftDateKey, getHabitsForDate, type Habit, type HabitLogs, type RelapseLogs } from "../../habitsStore";

export const getYesterdayKey = (todayKey: string): string => shiftDateKey(todayKey, -1);

// Quit habits scheduled yesterday that the user hasn't confirmed yet
// (neither marked clean nor reported as a relapse).
export const getPendingQuitHabits = (
    habits: Habit[],
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
): Habit[] => {
    const yesterdayKey = getYesterdayKey(todayKey);
    const scheduled = getHabitsForDate(habits, parseDateKey(yesterdayKey));
    const cleanYesterday = habitLogs[yesterdayKey] || [];
    const relapsedYesterday = relapseLogs[yesterdayKey] || [];

    return scheduled.filter((habit) =>
        habit.type === 'Quit a habit' &&
        !cleanYesterday.includes(habit.id) &&
        !relapsedYesterday.includes(habit.id)
    );
}
