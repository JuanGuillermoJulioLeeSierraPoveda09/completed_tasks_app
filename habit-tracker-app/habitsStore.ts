import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'habits-storage' });

const mmkvStorage: StateStorage = {
    setItem: (name, value) => mmkv.set(name, value),
    getItem: (name) => mmkv.getString(name) ?? null,
    removeItem: (name) => {
        mmkv.remove(name);
    },
};

export type HabitType = 'Build a habit' | 'Quit a habit' | 'Task';
export interface HabitReminder {
    hour: string;
    minute: string;
    period: 'AM' | 'PM';
}

export interface Habit {
    id: string;
    title: string;
    description: string;
    icon: string;
    color: string;
    frequency: string;
    selectedWeekDays?: boolean[];
    selectedMonthDays?: number[];
    type?: HabitType;
    createdAt?: string;
    quoteOrder?: number[];
    targetDate?: string;
    timeOfDay?: 'Morning' | 'Afternoon' | 'Evening';
    order?: number;
    reminder?: HabitReminder;
}

export type HabitDraft = Omit<Habit, 'id' | 'createdAt' | 'quoteOrder' | 'order'>;
export type HabitLogs = Record<string, string[]>;
export type RelapseLogs = Record<string, string[]>;
export type UncheckedLogs = Record<string, string[]>;

export const formatDateKey = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const parseDateKey = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
};

export const QUIT_QUOTE_COUNT = 6;
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffledQuoteOrder = () =>
    Array.from({ length: QUIT_QUOTE_COUNT }, (_, i) => i).sort(() => Math.random() - 0.5);
export const getHabitsForDate = (habits: Habit[], date: Date): Habit[] => {
    const dateKey = formatDateKey(date);
    const dayOfWeek = date.getDay();
    const dayOfMonth = date.getDate();
    return habits.filter((habit) => {
        if (habit.type === 'Task') {
            return habit.targetDate === dateKey;
        }
        if (habit.createdAt && dateKey < habit.createdAt) {
            return false;
        }
        if (habit.selectedWeekDays) {
            return habit.selectedWeekDays[dayOfWeek];
        }
        if (habit.selectedMonthDays) {
            return habit.selectedMonthDays.includes(dayOfMonth);
        }
        return true;
    });
};

export const isQuitPastDay = (habit: Habit, dateKey: string, todayKey: string): boolean =>
    habit.type === 'Quit a habit' &&
    !!habit.createdAt &&
    dateKey < todayKey &&
    dateKey >= habit.createdAt;

export const isQuitAutoCompleted = (
    habit: Habit,
    dateKey: string,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): boolean =>
    isQuitPastDay(habit, dateKey, todayKey) &&
    !(relapseLogs[dateKey] || []).includes(habit.id) &&
    !(uncheckedLogs[dateKey] || []).includes(habit.id);

export const isHabitDone = (
    habit: Habit,
    dateKey: string,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    todayKey: string
): boolean => {
    if (isQuitPastDay(habit, dateKey, todayKey)) {
        return isQuitAutoCompleted(habit, dateKey, relapseLogs, uncheckedLogs, todayKey);
    }
    return (habitLogs[dateKey] || []).includes(habit.id);
};

export const getDayProgress = (
    habits: Habit[],
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    date: Date
): { total: number; done: number } => {
    const dateKey = formatDateKey(date);
    const todayKey = formatDateKey(new Date());
    const scheduled = getHabitsForDate(habits, date);
    let done = 0;
    for (const habit of scheduled) {
        if (isHabitDone(habit, dateKey, habitLogs, relapseLogs, uncheckedLogs, todayKey)) done++;
    }
    return { total: scheduled.length, done };
};

export const getQuitQuoteIndex = (habit: Habit, dateKey: string): number | null => {
    if (habit.type !== 'Quit a habit' || !habit.quoteOrder || !habit.createdAt) return null;
    const startDate = parseDateKey(habit.createdAt);
    const currentDate = parseDateKey(dateKey);
    let diffDays = Math.round((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) diffDays = 0;
    return habit.quoteOrder[diffDays % QUIT_QUOTE_COUNT];
};

export const getQuitStreak = (
    habit: Habit,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs,
    activeDate: Date
): number => {
    if (!habit.createdAt) return 0;
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = formatDateKey(today);
    const currentActiveDate = new Date(activeDate);
    currentActiveDate.setHours(0, 0, 0, 0);
    const checkDate = currentActiveDate > today ? new Date(today) : new Date(currentActiveDate);
    const startDate = parseDateKey(habit.createdAt);

    while (checkDate >= startDate) {
        const key = formatDateKey(checkDate);
        if ((relapseLogs[key] || []).includes(habit.id)) break;

        const done = isHabitDone(habit, key, habitLogs, relapseLogs, uncheckedLogs, todayKey);
        if (done) {
            streak++;
        } else if (key !== todayKey) {
            break;
        }
        checkDate.setDate(checkDate.getDate() - 1);
    }
    return streak;
};

export const computeStreakStats = (
    habits: Habit[],
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    uncheckedLogs: UncheckedLogs
) => {
    if (habits.length === 0) {
        return { loggedCurrent: 0, loggedBest: 0, perfectCurrent: 0, perfectBest: 0 };
    }

    const MAX_DAYS = 3660;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const progressOn = (date: Date) => getDayProgress(habits, habitLogs, relapseLogs, uncheckedLogs, date);
    const isPerfect = (p: { total: number; done: number }) => p.total > 0 && p.done >= p.total;

    const todayProgress = progressOn(today);

    let countPerfect = 0;
    const perfectDate = new Date(today);
    if (isPerfect(todayProgress)) {
        countPerfect++;
    }
    perfectDate.setDate(perfectDate.getDate() - 1);
    for (let i = 0; i < MAX_DAYS && isPerfect(progressOn(perfectDate)); i++) {
        countPerfect++;
        perfectDate.setDate(perfectDate.getDate() - 1);
    }

    let countLogged = 0;
    const loggedDate = new Date(today);
    if (todayProgress.done > 0) {
        countLogged++;
    }
    loggedDate.setDate(loggedDate.getDate() - 1);
    for (let i = 0; i < MAX_DAYS && progressOn(loggedDate).done > 0; i++) {
        countLogged++;
        loggedDate.setDate(loggedDate.getDate() - 1);
    }

    let loggedBest = 0;
    let perfectBest = 0;
    let tempLogged = 0;
    let tempPerfect = 0;
    const historicDate = new Date(today);
    const historyDays = getHistoryDays(habits, today, MAX_DAYS);

    for (let i = 0; i < historyDays; i++) {
        const progress = progressOn(historicDate);

        if (progress.done > 0) {
            tempLogged++;
            if (tempLogged > loggedBest) loggedBest = tempLogged;
        } else {
            tempLogged = 0;
        }
        if (isPerfect(progress)) {
            tempPerfect++;
            if (tempPerfect > perfectBest) perfectBest = tempPerfect;
        } else {
            tempPerfect = 0;
        }
        historicDate.setDate(historicDate.getDate() - 1);
    }
    return {
        loggedCurrent: countLogged,
        loggedBest: Math.max(loggedBest, countLogged),
        perfectCurrent: countPerfect,
        perfectBest: Math.max(perfectBest, countPerfect),
    };
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_HISTORY_DAYS = 365;

const getHistoryDays = (habits: Habit[], today: Date, maxDays: number): number => {
    let earliestKey: string | null = null;
    for (const habit of habits) {
        for (const key of [habit.createdAt, habit.targetDate]) {
            if (key && (earliestKey === null || key < earliestKey)) earliestKey = key;
        }
    }
    if (earliestKey === null) return DEFAULT_HISTORY_DAYS;
    const days = Math.round((today.getTime() - parseDateKey(earliestKey).getTime()) / DAY_MS) + 1;
    return Math.min(Math.max(days, 1), maxDays);
};

const toggleIdInLog = (logs: Record<string, string[]>, dateKey: string, id: string) => {
    const current = logs[dateKey] || [];
    const updated = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    return { ...logs, [dateKey]: updated };
};

interface HabitsState {
    habits: Habit[];
    habitLogs: HabitLogs;
    relapseLogs: RelapseLogs;
    uncheckedLogs: UncheckedLogs;
    lastCheckInKey?: string; 
    toggleCompletion: (habitId: string, dateKey: string) => void;
    confirmRelapse: (habitId: string, dateKey: string) => void;
    setLastCheckIn: (dateKey: string) => void;
    createHabit: (draft: HabitDraft, dateKey: string) => Habit;
    updateHabit: (habitId: string, draft: HabitDraft, dateKey: string) => void;
    deleteHabit: (habitId: string) => void;
    reorderHabit: (habitId: string, toIndex: number, orderedIds: string[]) => void;
}

export const useHabitsStore = create<HabitsState>()(
    persist(
        (set, get) => ({
            habits: [],
            habitLogs: {},
            relapseLogs: {},
            uncheckedLogs: {},
            lastCheckInKey: undefined,
            toggleCompletion: (habitId, dateKey) => {
                const todayKey = formatDateKey(new Date());
                if (dateKey > todayKey) return;
                const habit = get().habits.find((h) => h.id === habitId);
                if (habit && isQuitPastDay(habit, dateKey, todayKey)) {
                    set((s) => ({ uncheckedLogs: toggleIdInLog(s.uncheckedLogs, dateKey, habitId) }));
                    return;
                }
                set((s) => ({ habitLogs: toggleIdInLog(s.habitLogs, dateKey, habitId) }));
            },
            confirmRelapse: (habitId, dateKey) => {
                set((s) => {
                    const currentRelapsed = s.relapseLogs[dateKey] || [];
                    if (currentRelapsed.includes(habitId)) return s;
                    return { relapseLogs: { ...s.relapseLogs, [dateKey]: [...currentRelapsed, habitId] } };
                });
            },
            setLastCheckIn: (dateKey) => {
                set({ lastCheckInKey: dateKey });
            },
            createHabit: (draft, dateKey) => {
                const habit: Habit = {
                    ...draft,
                    id: makeId(),
                    createdAt: dateKey,
                    quoteOrder: draft.type === 'Quit a habit' ? shuffledQuoteOrder() : undefined,
                    order: get().habits.length,
                };
                set((s) => ({ habits: [...s.habits, habit] }));
                return habit;
            },

            updateHabit: (habitId, draft, dateKey) => {
                set((s) => ({
                    habits: s.habits.map((h) => {
                        if (h.id !== habitId) return h;
                        return {
                            ...h,
                            ...draft,
                            createdAt: h.createdAt ?? dateKey,
                            quoteOrder: draft.type === 'Quit a habit' ? h.quoteOrder ?? shuffledQuoteOrder() : undefined,
                        };
                    }),
                }));
            },

            deleteHabit: (habitId) => {
                set((s) => {
                    const prune = (logs: Record<string, string[]>) => {
                        const next: Record<string, string[]> = {};
                        for (const key in logs) {
                            next[key] = logs[key].filter((id) => id !== habitId);
                        }
                        return next;
                    };
                    return {
                        habits: s.habits.filter((h) => h.id !== habitId),
                        habitLogs: prune(s.habitLogs),
                        relapseLogs: prune(s.relapseLogs),
                        uncheckedLogs: prune(s.uncheckedLogs),
                    };
                });
            },

            reorderHabit: (habitId, toIndex, orderedIds) => {
                set((s) => {
                    const prev = s.habits;
                    const fromIndex = orderedIds.indexOf(habitId);
                    if (fromIndex === -1) return { habits: [...prev] };
                    const ids = [...orderedIds];
                    ids.splice(fromIndex, 1);
                    ids.splice(Math.max(0, Math.min(toIndex, ids.length)), 0, habitId);
                    const byId = new Map(prev.map((h) => [h.id, h]));
                    const groupIds = new Set(ids);
                    const sortedAll = [...prev].sort((a, b) => (a.order || 0) - (b.order || 0));
                    let k = 0;
                    return {
                        habits: sortedAll.map((h, i) => {
                            const source = groupIds.has(h.id) ? byId.get(ids[k++])! : h;
                            return { ...source, order: i };
                        }),
                    };
                });
            },
        }),
        {
            name: 'habits-store-v1',
            version: 1,
            storage: createJSONStorage(() => mmkvStorage),
            partialize: (s) => ({
                habits: s.habits,
                habitLogs: s.habitLogs,
                relapseLogs: s.relapseLogs,
                uncheckedLogs: s.uncheckedLogs,
                lastCheckInKey: s.lastCheckInKey,
            }),
        }
    )
);