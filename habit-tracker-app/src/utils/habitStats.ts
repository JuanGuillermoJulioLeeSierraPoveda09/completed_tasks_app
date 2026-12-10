import {
    getHabitsForDate,
    getScheduleOn,
    hasRelapsed,
    isHabitDone,
    isQuitUnconfirmed,
    parseDateKey,
    shiftDateKey,
    type Habit,
    type HabitLogs,
    type RelapseLogs,
} from '../../habitsStore';
import type { WeekStart } from '../stores/settingsStore';
import { getDayColumn } from './week';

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

const breaksStreak = (status: DayStatus, dateKey: string, todayKey: string): boolean =>
    status === 'missed' || (status === 'unconfirmed' && dateKey < shiftDateKey(todayKey, -1));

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
        if (status === 'done') current++;
        else if (breaksStreak(status, key, todayKey)) break;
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
        } else if (breaksStreak(status, key, todayKey)) {
            run = 0;
        }
    }

    return { current, best };
};

export type StreakDay = {
    joinLeft: boolean;
    joinRight: boolean;
    done: boolean;
    fullWeek: boolean;
    isCurrentEnd: boolean;
};

export type StreakCalendar = {
    days: Map<string, StreakDay>;
    todayPending: boolean;
};

export const getStreakDays = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string,
    weekStartsOn: WeekStart
): StreakCalendar => {
    const days = new Map<string, StreakDay>();
    if (!habit.createdAt) return { days, todayPending: false };

    type RunDay = { key: string; kind: 'done' | 'rest' | 'pending' };
    let run: RunDay[] = [];

    const closeRun = (isCurrent: boolean) => {
        let end = run.map((d) => d.kind).lastIndexOf('done') + 1;
        while (end < run.length && run[end].kind === 'rest') end++;
        const kept = run.slice(0, end);
        const lastDone = kept.map((d) => d.kind).lastIndexOf('done');
        kept.forEach(({ key, kind }, i) => {
            const isDone = kind === 'done';
            days.set(key, {
                joinLeft: isDone && i > 0 && kept[i - 1].kind === 'done',
                joinRight: isDone && i < kept.length - 1 && kept[i + 1].kind === 'done',
                done: kind === 'done',
                fullWeek: false,
                isCurrentEnd: isCurrent && i === lastDone,
            });
        });
        run = [];
    };

    for (let key = habit.createdAt; key <= todayKey; key = shiftDateKey(key, 1)) {
        const status = getHabitDayStatus(habit, key, habitLogs, relapseLogs, todayKey);
        if (status === 'done') run.push({ key, kind: 'done' });
        else if (breaksStreak(status, key, todayKey)) closeRun(false);
        else if (run.length > 0) run.push({ key, kind: isScheduledOn(habit, key) ? 'pending' : 'rest' });
    }
    const isAlive = run.length > 0;
    closeRun(true);

    const todayPending = isAlive
        && isScheduledOn(habit, todayKey)
        && getHabitDayStatus(habit, todayKey, habitLogs, relapseLogs, todayKey) === 'none';

    const weekCache = new Map<string, boolean>();
    days.forEach((day, key) => {
        const weekStart = shiftDateKey(key, -getDayColumn(parseDateKey(key), weekStartsOn));
        let full = weekCache.get(weekStart);
        if (full === undefined) {
            full = true;
            for (let i = 0; i < 7 && full; i++) {
                const d = shiftDateKey(weekStart, i);
                if (!isScheduledOn(habit, d)) continue;
                full = d >= (habit.createdAt ?? '') && !!days.get(d)?.done;
            }
            weekCache.set(weekStart, full);
        }
        day.fullWeek = full;
    });

    return { days, todayPending };
};

const SCORE_WINDOW_DAYS = 180;
const SCORE_MIN_CHECKS = 60;

type Schedule = ReturnType<typeof getScheduleOn>;

const getScoreN = (schedule: Schedule): number => {
    if (schedule.selectedWeekDays) {
        const daysPerWeek = schedule.selectedWeekDays.filter(Boolean).length;
        return Math.max(SCORE_MIN_CHECKS, Math.round((daysPerWeek * SCORE_WINDOW_DAYS) / 7));
    }
    if (schedule.selectedMonthDays) {
        return Math.max(SCORE_MIN_CHECKS, Math.round((schedule.selectedMonthDays.length * SCORE_WINDOW_DAYS) / (30 * (schedule.monthInterval ?? 1))));
    }
    return Math.max(SCORE_MIN_CHECKS, SCORE_WINDOW_DAYS);
};

const getScoreAlpha = (N: number): number => 1 - Math.pow(0.005, 1 / N);

const MIN_STEP = 0.005;

const addDoneDay = (score: number, alpha: number): number =>
    Math.min(1, score + Math.max(alpha * (1 - score), MIN_STEP));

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
    const alphaBySchedule = new Map<Schedule, number>();
    const alphaOn = (dateKey: string): number => {
        const schedule = getScheduleOn(habit, dateKey);
        let alpha = alphaBySchedule.get(schedule);
        if (alpha === undefined) {
            alpha = getScoreAlpha(getScoreN(schedule));
            alphaBySchedule.set(schedule, alpha);
        }
        return alpha;
    };
    let score = 0;

    if (habit.createdAt) {
        for (let key = habit.createdAt; key <= todayKey; key = shiftDateKey(key, 1)) {
            const status = getHabitDayStatus(habit, key, habitLogs, relapseLogs, todayKey);
            if (status === 'done') score = addDoneDay(score, alphaOn(key));
            else if (status === 'missed') score -= alphaOn(key) * score;
        }
    }

    const currentAlpha = alphaOn(todayKey);
    let daysToMax = 0;
    for (let s = score; s < 1; s = addDoneDay(s, currentAlpha)) daysToMax++;

    if (score >= 1) return { percent: 100, daysToMax: 0 };
    return { percent: Math.min(99, Math.round(score * 100)), daysToMax };
};