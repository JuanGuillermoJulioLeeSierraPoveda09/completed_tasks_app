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

// 'unconfirmed': past day of a quit habit with neither a clean check nor a relapse.
// It shows neutral and doesn't count for the score, but it does break streaks:
// a streak only lasts while every day is confirmed. Yesterday is the exception
// while the daily check-in can still ask about it.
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

// How a day sits inside a streak, for drawing the band in the calendar.
// joinLeft / joinRight: the streak continues into the previous / next day.
// done: the day itself was completed (false for rest days the band only crosses,
// like a Tuesday in a Mon-Wed-Fri habit).
// fullWeek: the streak covers the whole week this day belongs to.
// isCurrentEnd: last day of the streak that is still alive (where the flame goes).
export type StreakDay = {
    joinLeft: boolean;
    joinRight: boolean;
    done: boolean;
    fullWeek: boolean;
    isCurrentEnd: boolean;
};

export type StreakCalendar = {
    days: Map<string, StreakDay>;
    // Today is scheduled, not done yet, and the current streak is still alive.
    todayPending: boolean;
};

// Same rules as getHabitStreaks: a streak runs from its first done day, crossing
// days that don't count, and stops at any day that breaks it. Rest days (not
// scheduled) right after its last done day belong to it too, so a Mon-Wed-Fri
// habit fills its weekend.
export const getStreakDays = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string,
    weekStartsOn: WeekStart
): StreakCalendar => {
    const days = new Map<string, StreakDay>();
    if (!habit.createdAt) return { days, todayPending: false };

    // 'rest': not scheduled. 'pending': scheduled but still open (today not done
    // yet, or yesterday waiting for the check-in); the band doesn't cover it.
    type RunDay = { key: string; kind: 'done' | 'rest' | 'pending' };
    let run: RunDay[] = [];

    const closeRun = (isCurrent: boolean) => {
        // After the last done day keep only the rest days that follow it directly.
        let end = run.map((d) => d.kind).lastIndexOf('done') + 1;
        while (end < run.length && run[end].kind === 'rest') end++;
        const kept = run.slice(0, end);
        kept.forEach(({ key, kind }, i) => {
            // Only done days are painted, so the band joins two days only when
            // both were done (a daily habit stays one bar; Mon-Wed-Fri gets dots).
            const isDone = kind === 'done';
            days.set(key, {
                joinLeft: isDone && i > 0 && kept[i - 1].kind === 'done',
                joinRight: isDone && i < kept.length - 1 && kept[i + 1].kind === 'done',
                done: kind === 'done',
                fullWeek: false,
                isCurrentEnd: isCurrent && i === kept.length - 1,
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
    // Whatever is still open at today is the current streak.
    const isAlive = run.length > 0;
    closeRun(true);

    const todayPending = isAlive
        && isScheduledOn(habit, todayKey)
        && getHabitDayStatus(habit, todayKey, habitLogs, relapseLogs, todayKey) === 'none';

    // A week is complete when every day it had to be done was done. Rest days
    // don't count either way; a scheduled day before the habit existed, missed,
    // or still ahead (this week isn't over) leaves the week incomplete.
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

// Curve C: frequent habits follow time (a perfect daily habit reaches 90% in about
// 11 weeks), while rare habits also need a minimum number of checks, so a weekly
// habit can't jump to 80% with only 5 checks.
const SCORE_WINDOW_DAYS = 180;
const SCORE_MIN_CHECKS = 60;

type Schedule = ReturnType<typeof getScheduleOn>;

const getScoreN = (schedule: Schedule): number => {
    if (schedule.selectedWeekDays) {
        const daysPerWeek = schedule.selectedWeekDays.filter(Boolean).length;
        return Math.max(SCORE_MIN_CHECKS, Math.round((daysPerWeek * SCORE_WINDOW_DAYS) / 7));
    }
    if (schedule.selectedMonthDays) {
        return Math.max(SCORE_MIN_CHECKS, Math.round((schedule.selectedMonthDays.length * SCORE_WINDOW_DAYS) / 30));
    }
    return Math.max(SCORE_MIN_CHECKS, SCORE_WINDOW_DAYS);
};

// Exponential moving average: each counted day moves the score a fraction α toward
// 1 (done) or toward 0 (missed). With this α the last N counted days carry 99.5%
// of the weight.
const getScoreAlpha = (N: number): number => 1 - Math.pow(0.005, 1 / N);

// Near 100% the EMA step becomes tiny and the shown percent would stall for weeks.
// A done day always adds at least half a point, so the number never repeats for
// more than 3 days and actually reaches 100%.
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
    // Each day uses the α of the schedule that was in force that day, so editing the
    // frequency doesn't rewrite the past score: it only changes the pace from then on.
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

    // Future days follow the current schedule.
    const currentAlpha = alphaOn(todayKey);
    let daysToMax = 0;
    for (let s = score; s < 1; s = addDoneDay(s, currentAlpha)) daysToMax++;

    if (score >= 1) return { percent: 100, daysToMax: 0 };
    return { percent: Math.min(99, Math.round(score * 100)), daysToMax };
};