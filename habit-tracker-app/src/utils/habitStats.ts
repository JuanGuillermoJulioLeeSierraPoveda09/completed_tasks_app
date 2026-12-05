import {
    getHabitsForDate,
    isHabitDone,
    parseDateKey,
    formatDateKey,
    type Habit,
    type HabitLogs,
    type RelapseLogs,
    type UncheckedLogs,
} from '../../habitsStore';

export type DayStatus = 'done' | 'missed' | 'none';

const shiftKey = (dateKey: string, days: number): string => {
    const date = parseDateKey(dateKey);
    date.setDate(date.getDate() + days);
    return formatDateKey(date);
};

const isScheduledOn = (habit: Habit, dateKey: string): boolean =>
    getHabitsForDate([habit], parseDateKey(dateKey)).length > 0;

export const getHabitDayStatus = (
    habit: Habit,
    dateKey: string,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): DayStatus => {
    if (!habit.createdAt || dateKey > todayKey) return 'none';
    if (!isScheduledOn(habit, dateKey)) return 'none';
    if (habit.type === 'Quit a habit' && (relapseLogs[dateKey] || []).includes(habit.id)) return 'missed';
    if (isHabitDone(habit, dateKey, habitLogs, relapseLogs, uncheckedLogs, todayKey)) return 'done';
    if (dateKey === todayKey) return 'none';
    return 'missed';
};

export const getHabitStreaks = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): { current: number; best: number } => {
    if (!habit.createdAt) return { current: 0, best: 0 };
    const statusOf = (key: string) =>
        getHabitDayStatus(habit, key, habitLogs, relapseLogs, uncheckedLogs, todayKey);

    let current = 0;
    for (let key = todayKey; key >= habit.createdAt; key = shiftKey(key, -1)) {
        const status = statusOf(key);
        if (status === 'missed') break;
        if (status === 'done') current++;
    }

    let best = 0;
    let run = 0;
    for (let key = habit.createdAt; key <= todayKey; key = shiftKey(key, 1)) {
        const status = statusOf(key);
        if (status === 'done') {
            run++;
            best = Math.max(best, run);
        } else if (status === 'missed') {
            run = 0;
        }
    }

    return { current, best };
};

const getScoreN = (habit: Habit): number => {
    if (habit.selectedWeekDays) {
        const daysPerWeek = habit.selectedWeekDays.filter(Boolean).length;
        return Math.max(8, Math.round((daysPerWeek * 30) / 7));
    }
    if (habit.selectedMonthDays) return Math.max(8, habit.selectedMonthDays.length);
    return 30;
};

export type HabitScore = {
    percent: number;
    daysToMax: number;
};

export const getHabitScore = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): HabitScore => {
    const N = getScoreN(habit);
    const maxPoints = 5 * N;
    if (!habit.createdAt) return { percent: 0, daysToMax: N };
    let points = 0;

    for (let key = habit.createdAt; key <= todayKey; key = shiftKey(key, 1)) {
        const status = getHabitDayStatus(habit, key, habitLogs, relapseLogs, uncheckedLogs, todayKey);
        if (status === 'done') points = Math.min(maxPoints, points + 5);
        else if (status === 'missed') points = Math.max(0, points - 6);
    }

    const daysToMax = Math.ceil((maxPoints - points) / 5);
    if (points === maxPoints) return { percent: 100, daysToMax };
    return { percent: Math.min(99, Math.round((points * 20) / N)), daysToMax };
};