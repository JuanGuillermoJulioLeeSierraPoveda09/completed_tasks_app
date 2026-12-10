import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { createMMKV } from 'react-native-mmkv';
import i18n from './i18n';
import { formatDateKey, getMonthDaysIn, isInMonthInterval, parseDateKey } from './habitsStore';
import type { Habit, HabitDraft, HabitReminder } from './habitsStore';
import { useSettingsStore, REMINDER_SLOTS, type ReminderSlot } from './src/stores/settingsStore';

const prefs = createMMKV({ id: 'notification-prefs' });
const PROMPT_SNOOZED_AT = 'promptSnoozedAt';
const REPROMPT_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

export const REMINDERS_CHANNEL_ID = 'habit-reminders';

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

export async function ensureReminderChannel() {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
        name: i18n.t('remindersChannelName'),
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#00B763',
    });
}

export async function shouldShowNotificationPrompt() {
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (granted || !canAskAgain) return false;
    const snoozedAt = prefs.getNumber(PROMPT_SNOOZED_AT);
    return snoozedAt === undefined || Date.now() - snoozedAt > REPROMPT_AFTER_MS;
}

export function snoozeNotificationPrompt() {
    prefs.set(PROMPT_SNOOZED_AT, Date.now());
}

export async function requestNotificationPermission() {
    await ensureReminderChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) {
        return false;
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    return granted;
}

export async function areNotificationsEnabled() {
    const { granted } = await Notifications.getPermissionsAsync();
    return granted;
}

export function openNotificationSettings() {
    Linking.openSettings();
}

export function to24Hour(reminder: HabitReminder) {
    const hour = (parseInt(reminder.hour, 10) % 12) + (reminder.period === 'PM' ? 12 : 0);
    const minute = parseInt(reminder.minute, 10);
    return { hour, minute };
}

async function canSendReminders() {
    if (!useSettingsStore.getState().notificationsEnabled) return false;
    return areNotificationsEnabled();
}

export async function cancelHabitReminders(habitId: string) {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const HabitReminders = scheduled.filter((n) => n.content.data?.habitId === habitId);
    await Promise.all(HabitReminders.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

const DAYS_IN_EVERY_MONTH = 28;
const MONTHS_AHEAD = 3;

export function getMonthEndReminderDates(monthDays: number[], hour: number, minute: number, now: Date): Date[] {
    const longDays = monthDays.filter((day) => day > DAYS_IN_EVERY_MONTH);
    const shortDays = monthDays.filter((day) => day <= DAYS_IN_EVERY_MONTH);
    if (longDays.length === 0) return [];

    const dates: Date[] = [];
    for (let i = 0; i < MONTHS_AHEAD; i++) {
        const year = now.getFullYear();
        const month = now.getMonth() + i;
        for (const day of getMonthDaysIn(longDays, year, month)) {
            if (shortDays.includes(day)) continue;
            const date = new Date(year, month, day, hour, minute, 0, 0);
            if (date.getTime() > now.getTime()) dates.push(date);
        }
    }
    return dates;
}

export function getIntervalReminderDates(
    monthDays: number[],
    interval: number,
    anchorKey: string,
    hour: number,
    minute: number,
    now: Date
): Date[] {
    const dates: Date[] = [];
    for (let i = 0; i <= interval * 2; i++) {
        const year = now.getFullYear();
        const month = now.getMonth() + i;
        if (!isInMonthInterval(interval, anchorKey, year, month)) continue;
        for (const day of getMonthDaysIn(monthDays, year, month)) {
            const date = new Date(year, month, day, hour, minute, 0, 0);
            if (date.getTime() > now.getTime()) dates.push(date);
        }
    }
    return dates;
}

type ReminderHabit = HabitDraft & { createdAt?: string };

function buildReminderTriggers(habit: ReminderHabit, hour: number, minute: number): Notifications.SchedulableNotificationTriggerInput[] {
    const channelId = REMINDERS_CHANNEL_ID;
    const { DAILY, WEEKLY, MONTHLY, DATE } = Notifications.SchedulableTriggerInputTypes;

    if (habit.type === 'Task') {
        if (!habit.targetDate) return [];
        const date = parseDateKey(habit.targetDate);
        date.setHours(hour, minute, 0, 0);
        return date.getTime() > Date.now() ? [{ type: DATE, date, channelId}] : [];
    }
    if (habit.selectedWeekDays) {
        if (habit.selectedWeekDays.every(Boolean)) return [{ type: DAILY, hour, minute, channelId }];
        return habit.selectedWeekDays.flatMap((isSelected, dayIndex) =>
            isSelected ? [{ type: WEEKLY, weekday: dayIndex + 1, hour, minute, channelId }] : []
        );
    }
    if  (habit.selectedMonthDays) {
        const interval = habit.monthInterval ?? 1;
        if (interval > 1) {
            const now = new Date();
            return getIntervalReminderDates(habit.selectedMonthDays, interval, habit.createdAt ?? formatDateKey(now), hour, minute, now)
                .map((date) => ({ type: DATE, date, channelId }));
        }
        const monthly: Notifications.SchedulableNotificationTriggerInput[] = habit.selectedMonthDays
            .filter((day) => day <= DAYS_IN_EVERY_MONTH)
            .map((day) => ({ type: MONTHLY, day, hour, minute, channelId }));
        const monthEnd: Notifications.SchedulableNotificationTriggerInput[] =
            getMonthEndReminderDates(habit.selectedMonthDays, hour, minute, new Date())
                .map((date) => ({ type: DATE, date, channelId }));
        return [...monthly, ...monthEnd];
    }
    return [{ type: DAILY, hour, minute, channelId }];
}

export async function scheduleHabitReminder(habitId: string, habit: ReminderHabit) {
    await cancelHabitReminders(habitId);
    if (!habit.reminder) return;
    if (!(await canSendReminders())) return;

    await ensureReminderChannel();
    const { hour, minute } = to24Hour(habit.reminder);
    const content = {
        title: i18n.t('reminderNotifTitle', { habit: habit.title }),
        body: i18n.t('reminderNotifBody'),
        sound: true,
        data: { habitId },
    };

    await Promise.all(
        buildReminderTriggers(habit, hour, minute).map((trigger) => Notifications.scheduleNotificationAsync({ content, trigger }))
    );
}

const slotNotificationId = (slot: ReminderSlot) => `slot-reminder-${slot}`;

export async function cancelSlotReminder(slot: ReminderSlot) {
    await Notifications.cancelScheduledNotificationAsync(slotNotificationId(slot));
}

export async function scheduleSlotReminder(slot: ReminderSlot) {
    await cancelSlotReminder(slot);

    const slotReminder = useSettingsStore.getState().slotReminders[slot];
    if (!slotReminder.enabled) return;
    if (!(await canSendReminders())) return;

    await ensureReminderChannel();
    const { hour, minute } = to24Hour(slotReminder.time);
    await Notifications.scheduleNotificationAsync({
        identifier: slotNotificationId(slot),
        content: {
            title: i18n.t(`${slot}NotifTitle`),
            body: i18n.t(`${slot}NotifBody`),
            sound: true,
            data: { slot },
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
            channelId: REMINDERS_CHANNEL_ID,
        },
    });
}

export async function rescheduleSlotReminders() {
    await Promise.all(REMINDER_SLOTS.map((slot) => scheduleSlotReminder(slot)));
}

export async function rescheduleAllReminders(habits: Habit[]) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await canSendReminders())) return;
    await Promise.all([
        ...habits.map((habit) => scheduleHabitReminder(habit.id, habit)),
        rescheduleSlotReminders(),
    ]);
}