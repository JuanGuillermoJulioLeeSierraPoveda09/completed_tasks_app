import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import { createMMKV } from 'react-native-mmkv';
import { AVAILABLE_COLORS, OLD_COLORS, REPLACED_COLORS_V4 } from './src/constants/habitOptions';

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

export interface ScheduleVersion {
    until: string;
    selectedWeekDays?: boolean[];
    selectedMonthDays?: number[];
    monthInterval?: number;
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
    monthInterval?: number;
    type?: HabitType;
    createdAt?: string;
    quoteOrder?: number[];
    targetDate?: string;
    timeOfDay?: 'Morning' | 'Afternoon' | 'Evening';
    order?: number;
    reminder?: HabitReminder;
    pastSchedules?: ScheduleVersion[];
}

export type HabitDraft = Omit<Habit, 'id' | 'createdAt' | 'quoteOrder' | 'order' | 'pastSchedules'>;
export type HabitLogs = Record<string, string[]>;
export type RelapseLogs = Record<string, string[]>;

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

export const shiftDateKey = (dateKey: string, days: number): string => {
    const date = parseDateKey(dateKey);
    date.setDate(date.getDate() + days);
    return formatDateKey(date);
};

export const QUIT_QUOTE_COUNT = 6;
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffledQuoteOrder = () =>
    Array.from({ length: QUIT_QUOTE_COUNT }, (_, i) => i).sort(() => Math.random() - 0.5);
type Schedule = Pick<Habit, 'selectedWeekDays' | 'selectedMonthDays' | 'monthInterval'>;

export const getScheduleOn = (habit: Habit, dateKey: string): Schedule => {
    for (const past of habit.pastSchedules ?? []) {
        if (dateKey < past.until) return past;
    }
    return habit;
};

export const getHabitsForDate = (habits: Habit[], date: Date): Habit[] => {
    const dateKey = formatDateKey(date);
    const dayOfWeek = date.getDay();
    return habits.filter((habit) => {
        if (habit.type === 'Task') {
            return habit.targetDate === dateKey;
        }
        if (habit.createdAt && dateKey < habit.createdAt) {
            return false;
        }
        const schedule = getScheduleOn(habit, dateKey);
        if (schedule.selectedWeekDays) {
            return schedule.selectedWeekDays[dayOfWeek];
        }
        if (schedule.selectedMonthDays) {
            return isMonthDayScheduled(schedule.selectedMonthDays, date)
                && isInMonthInterval(schedule.monthInterval, habit.createdAt, date.getFullYear(), date.getMonth());
        }
        return true;
    });
};

export const getMonthDaysIn = (monthDays: number[], year: number, month: number): number[] => {
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    return [...new Set(monthDays.map((day) => Math.min(day, lastDayOfMonth)))];
};

export const isInMonthInterval = (
    interval: number | undefined,
    anchorKey: string | undefined,
    year: number,
    month: number
): boolean => {
    const every = interval ?? 1;
    if (every <= 1 || !anchorKey) return true;
    const anchor = parseDateKey(anchorKey);
    const diff = (year - anchor.getFullYear()) * 12 + (month - anchor.getMonth());
    return ((diff % every) + every) % every === 0;
};

const isMonthDayScheduled = (monthDays: number[], date: Date): boolean =>
    getMonthDaysIn(monthDays, date.getFullYear(), date.getMonth()).includes(date.getDate());

export const hasRelapsed = (habit: Habit, dateKey: string, relapseLogs: RelapseLogs): boolean =>
    habit.type === 'Quit a habit' && (relapseLogs[dateKey] || []).includes(habit.id);

export const isHabitDone = (
    habit: Habit,
    dateKey: string,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs
): boolean =>
    !hasRelapsed(habit, dateKey, relapseLogs) && (habitLogs[dateKey] || []).includes(habit.id);

export const isQuitUnconfirmed = (
    habit: Habit,
    dateKey: string,
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
): boolean =>
    habit.type === 'Quit a habit' &&
    dateKey < todayKey &&
    !hasRelapsed(habit, dateKey, relapseLogs) &&
    !isHabitDone(habit, dateKey, habitLogs, relapseLogs);

type DayProgress = { total: number; done: number; scheduled: number };

export const getDayProgress = (
    habits: Habit[],
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    date: Date,
    todayKey: string
): DayProgress => {
    const dateKey = formatDateKey(date);
    const scheduledHabits = getHabitsForDate(habits, date);
    let total = 0;
    let done = 0;
    for (const habit of scheduledHabits) {
        if (isQuitUnconfirmed(habit, dateKey, habitLogs, relapseLogs, todayKey)) continue;
        total++;
        if (isHabitDone(habit, dateKey, habitLogs, relapseLogs)) done++;
    }
    return { total, done, scheduled: scheduledHabits.length };
};

export const getQuitQuoteIndex = (habit: Habit, dateKey: string): number | null => {
    if (habit.type !== 'Quit a habit' || !habit.quoteOrder || !habit.createdAt) return null;
    const startDate = parseDateKey(habit.createdAt);
    const currentDate = parseDateKey(dateKey);
    let diffDays = Math.round((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) diffDays = 0;
    return habit.quoteOrder[diffDays % QUIT_QUOTE_COUNT];
};

export const computeStreakStats = (
    habits: Habit[],
    habitLogs: HabitLogs,
    relapseLogs: RelapseLogs,
    todayKey: string
) => {
    if (habits.length === 0) {
        return { loggedCurrent: 0, loggedBest: 0, perfectCurrent: 0, perfectBest: 0 };
    }

    const MAX_DAYS = 3660;
    const today = parseDateKey(todayKey);
    const historyDays = getHistoryDays(habits, today, MAX_DAYS);

    const days: DayProgress[] = [];
    const date = new Date(today);
    for (let i = 0; i < historyDays; i++) {
        days.push(getDayProgress(habits, habitLogs, relapseLogs, date, todayKey));
        date.setDate(date.getDate() - 1);
    }

    const isRestDay = (p: DayProgress) => p.scheduled === 0;
    const isPerfect = (p: DayProgress) => p.total > 0 && p.done >= p.total;
    const isLogged = (p: DayProgress) => p.done > 0;

    const currentStreak = (counts: (p: DayProgress) => boolean) => {
        let streak = 0;
        for (let i = 0; i < days.length; i++) {
            if (isRestDay(days[i])) continue;
            if (counts(days[i])) streak++;
            else if (i > 0) break;
        }
        return streak;
    };

    const bestStreak = (counts: (p: DayProgress) => boolean) => {
        let best = 0;
        let run = 0;
        for (let i = days.length - 1; i >= 0; i--) {
            if (isRestDay(days[i])) continue;
            run = counts(days[i]) ? run + 1 : 0;
            best = Math.max(best, run);
        }
        return best;
    };

    const loggedCurrent = currentStreak(isLogged);
    const perfectCurrent = currentStreak(isPerfect);
    return {
        loggedCurrent,
        loggedBest: Math.max(bestStreak(isLogged), loggedCurrent),
        perfectCurrent,
        perfectBest: Math.max(bestStreak(isPerfect), perfectCurrent),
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

const scheduleKey = (schedule: Schedule) =>
    JSON.stringify({
        week: schedule.selectedWeekDays ?? null,
        month: schedule.selectedMonthDays ? [...schedule.selectedMonthDays].sort((a, b) => a - b) : null,
        interval: schedule.selectedMonthDays ? schedule.monthInterval ?? 1 : null,
    });

const getUpdatedPastSchedules = (
    habit: Habit,
    draft: HabitDraft,
    todayKey: string
): ScheduleVersion[] | undefined => {
    const past = habit.pastSchedules ?? [];
    if (habit.type === 'Task') return habit.pastSchedules;
    if (scheduleKey(habit) === scheduleKey(draft)) return habit.pastSchedules;
    if (!habit.createdAt || todayKey <= habit.createdAt) return habit.pastSchedules;
    if (past.length > 0 && past[past.length - 1].until === todayKey) return habit.pastSchedules;
    return [
        ...past,
        {
            until: todayKey,
            selectedWeekDays: habit.selectedWeekDays,
            selectedMonthDays: habit.selectedMonthDays,
            monthInterval: habit.monthInterval,
        },
    ];
};

const toggleIdInLog = (logs: Record<string, string[]>, dateKey: string, id: string) => {
    const current = logs[dateKey] || [];
    const updated = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    return { ...logs, [dateKey]: updated };
};

const addIdToLog = (logs: Record<string, string[]>, dateKey: string, id: string) => {
    const current = logs[dateKey] || [];
    if (current.includes(id)) return logs;
    return { ...logs, [dateKey]: [...current, id] };
};

type PersistedHabitsState = Pick<HabitsState, 'habits' | 'habitLogs' | 'relapseLogs' | 'lastCheckInKey'>;
type PersistedHabitsStateV1 = PersistedHabitsState & { uncheckedLogs?: Record<string, string[]> };

const migrateToV2 = (state: PersistedHabitsStateV1): PersistedHabitsState => {
    const todayKey = formatDateKey(new Date());
    const limitKey = state.lastCheckInKey === todayKey ? todayKey : shiftDateKey(todayKey, -1);
    const uncheckedLogs = state.uncheckedLogs ?? {};
    let habitLogs = state.habitLogs ?? {};
    const relapseLogs = state.relapseLogs ?? {};

    for (const habit of state.habits ?? []) {
        if (habit.type !== 'Quit a habit' || !habit.createdAt) continue;
        for (let key = habit.createdAt; key < limitKey; key = shiftDateKey(key, 1)) {
            if (getHabitsForDate([habit], parseDateKey(key)).length === 0) continue;
            if ((relapseLogs[key] || []).includes(habit.id)) continue;
            if ((uncheckedLogs[key] || []).includes(habit.id)) continue;
            habitLogs = addIdToLog(habitLogs, key, habit.id);
        }
    }

    return {
        habits: state.habits ?? [],
        habitLogs,
        relapseLogs,
        lastCheckInKey: state.lastCheckInKey,
    };
};

const migrateColorsToV3 = (state: PersistedHabitsState): PersistedHabitsState => ({
    ...state,
    habits: (state.habits ?? []).map((habit) => {
        const index = OLD_COLORS.indexOf(habit.color.toUpperCase());
        return index === -1 ? habit : { ...habit, color: AVAILABLE_COLORS[index] };
    }),
});

const migrateColorsToV4 = (state: PersistedHabitsState): PersistedHabitsState => ({
    ...state,
    habits: (state.habits ?? []).map((habit) => {
        const replacement = REPLACED_COLORS_V4[habit.color.toUpperCase()];
        return replacement ? { ...habit, color: replacement } : habit;
    }),
});

interface HabitsState {
    habits: Habit[];
    habitLogs: HabitLogs;
    relapseLogs: RelapseLogs;
    lastCheckInKey?: string;
    toggleCompletion: (habitId: string, dateKey: string) => void;
    confirmClean: (habitId: string, dateKey: string) => void;
    confirmRelapse: (habitId: string, dateKey: string) => void;
    setLastCheckIn: (dateKey: string) => void;
    clearHistory: () => void;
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
            lastCheckInKey: undefined,
            toggleCompletion: (habitId, dateKey) => {
                const todayKey = formatDateKey(new Date());
                if (dateKey > todayKey) return;
                set((s) => ({ habitLogs: toggleIdInLog(s.habitLogs, dateKey, habitId) }));
            },
            confirmClean: (habitId, dateKey) => {
                set((s) => ({ habitLogs: addIdToLog(s.habitLogs, dateKey, habitId) }));
            },
            confirmRelapse: (habitId, dateKey) => {
                if (dateKey > formatDateKey(new Date())) return;
                set((s) => ({ relapseLogs: addIdToLog(s.relapseLogs, dateKey, habitId) }));
            },
            setLastCheckIn: (dateKey) => {
                set({ lastCheckInKey: dateKey });
            },
            clearHistory: () => {
                set({ habitLogs: {}, relapseLogs: {} });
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
                const todayKey = formatDateKey(new Date());
                set((s) => ({
                    habits: s.habits.map((h) => {
                        if (h.id !== habitId) return h;
                        const type = h.type ?? draft.type;
                        return {
                            ...h,
                            ...draft,
                            type,
                            createdAt: h.createdAt ?? dateKey,
                            quoteOrder: type === 'Quit a habit' ? h.quoteOrder ?? shuffledQuoteOrder() : undefined,
                            pastSchedules: getUpdatedPastSchedules(h, draft, todayKey),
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
            version: 4,
            storage: createJSONStorage(() => mmkvStorage),
            partialize: (s): PersistedHabitsState => ({
                habits: s.habits,
                habitLogs: s.habitLogs,
                relapseLogs: s.relapseLogs,
                lastCheckInKey: s.lastCheckInKey,
            }),
            migrate: (persistedState, version) => {
                let state = persistedState as PersistedHabitsState;
                if (version < 2) state = migrateToV2(state as PersistedHabitsStateV1);
                if (version < 3) state = migrateColorsToV3(state);
                if (version < 4) state = migrateColorsToV4(state);
                return state;
            },
        }
    )
);