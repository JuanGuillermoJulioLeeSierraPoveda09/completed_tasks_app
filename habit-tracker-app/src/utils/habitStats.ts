import {
    getHabitsForDate,
    hasRelapsed,
    isHabitDone,
    isQuitUnconfirmed,
    parseDateKey,
    shiftDateKey,
    type Habit,
    type HabitLogs,
    type RelapseLogs,
} from '../../habitsStore';

// 'unconfirmed': past day of a quit habit with neither a clean check nor a relapse.
// It is neutral: it doesn't count for the score and doesn't break streaks.
export type DayStatus = 'done' | 'missed' | 'unconfirmed' | 'none';

const isScheduledOn = (habit: Habit, dateKey: string): boolean =>
    getHabitsForDate([habit], parseDateKey(dateKey)).length > 0;

export const getHabitDayStatus = (
    habit: Habit,
    dateKey: string,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
): DayStatus => {
    if (!habit.createdAt || dateKey > todayKey) return 'none';
    if (!isScheduledOn(habit, dateKey)) return 'none';
    if (hasRelapsed(habit, dateKey, relapseLogs)) return 'missed';
    if (isHabitDone(habit, dateKey, habitLogs, relapseLogs)) return 'done';
    if (dateKey === todayKey) return 'none';
    if (isQuitUnconfirmed(habit, dateKey, habitLogs, relapseLogs, todayKey)) return 'unconfirmed';
    return 'missed';
};

export const getCurrentStreak = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string,
    untilKey: string = todayKey
): number => {
    if (!habit.createdAt) return 0;
    const startKey = untilKey < todayKey ? untilKey : todayKey;
    let current = 0;
    for (let key = startKey; key >= habit.createdAt; key = shiftDateKey(key, -1)) {
        const status = getHabitDayStatus(habit, key, habitLogs, relapseLogs, todayKey);
        if (status === 'missed') break;
        if (status === 'done') current++;
    }
    return current;
};

export const getHabitStreaks = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
): { current: number; best: number } => {
    if (!habit.createdAt) return { current: 0, best: 0 };
    const statusOf = (key: string) => getHabitDayStatus(habit, key, habitLogs, relapseLogs, todayKey);

    const current = getCurrentStreak(habit, habitLogs, relapseLogs, todayKey);

    let best = 0;
    let run = 0;
    for (let key = habit.createdAt; key <= todayKey; key = shiftDateKey(key, 1)) {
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

const SCORE_WINDOW_DAYS = 60;

const getScoreN = (habit: Habit): number => {
    if (habit.selectedWeekDays) {
        const daysPerWeek = habit.selectedWeekDays.filter(Boolean).length;
        return Math.max(8, Math.round((daysPerWeek * SCORE_WINDOW_DAYS) / 7));
    }
    if (habit.selectedMonthDays) {
        return Math.max(8, Math.round((habit.selectedMonthDays.length * SCORE_WINDOW_DAYS) / 30));
    }
    return SCORE_WINDOW_DAYS;
};

export type HabitScore = {
    percent: number;
    daysToMax: number;
};

export const getHabitScore = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
): HabitScore => {
    const N = getScoreN(habit);
    const maxPoints = 5 * N;
    if (!habit.createdAt) return { percent: 0, daysToMax: N };
    let points = 0;

    for (let key = habit.createdAt; key <= todayKey; key = shiftDateKey(key, 1)) {
        const status = getHabitDayStatus(habit, key, habitLogs, relapseLogs, todayKey);
        if (status === 'done') points = Math.min(maxPoints, points + 5);
        else if (status === 'missed') points = Math.max(0, points - 6);
    }

    const daysToMax = Math.ceil((maxPoints - points) / 5);
    if (points === maxPoints) return { percent: 100, daysToMax };
    return { percent: Math.min(99, Math.round((points * 20) / N)), daysToMax };
};