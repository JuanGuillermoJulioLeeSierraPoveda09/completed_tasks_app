import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useHabitsStore, getQuitQuoteIndex, formatDateKey, type HabitDraft } from '../../habitsStore';
import { useTheme } from "../../src/theme/useTheme";
import type { ThemeColors } from "../../src/theme/colors";
import { FONTS } from "../../fonts";
import { useTodayKey } from "../../src/hooks/useTodayKey";
import { useSettingsStore } from "../../src/stores/settingsStore";
import { getHabitStreaks, getHabitScore, getHabitDayStatus, getStreakDays } from "../../src/utils/habitStats";
import { formatWeekDaysLong, formatMonthDaysDisplay } from "../../src/utils/frequency";
import { toLocaleTag } from "../../src/utils/locale";
import { QUIT_QUOTE_KEYS } from "../../src/constants/quitQuotes";
import { rotateWeekDays } from '../../src/utils/week';
import MonthCalendar, { type DayInfo } from '../../src/components/MonthCalendar';
import HabitFormModal from '../../src/components/HabitFormModal';
import { saveHabitDraft } from '../../src/utils/saveHabit';
import ScoreInfoModal from '../../src/components/ScoreInfoModal';
import { mixColors } from '../../src/utils/color';

export default function HabitDetailScreen() {
    const { t, i18n } = useTranslation();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { id } = useLocalSearchParams<{ id: string }>();
    const habit = useHabitsStore((s) => s.habits.find((h) => h.id === id));
    const habitLogs = useHabitsStore((s) => s.habitLogs);
    const relapseLogs = useHabitsStore((s) => s.relapseLogs);
    const weekStartsOn = useSettingsStore((s) => s.weekStartsOn);
    const todayKey = useTodayKey();
    const localeTag = toLocaleTag(i18n.language);

    useEffect(() => {
        if (habit) return;
        if (router.canGoBack()) router.back();
        else router.replace('/');
    }, [habit]);

    const stats = useMemo(() => {
        if (!habit) return null;
        return {
            streaks: getHabitStreaks(habit, habitLogs, relapseLogs, todayKey),
            score: getHabitScore(habit, habitLogs, relapseLogs, todayKey),
        };
    }, [habit, habitLogs, relapseLogs, todayKey]);

    const daysText = useMemo(() => {
        if (!habit) return '';
        if (habit.selectedWeekDays) return formatWeekDaysLong(habit.selectedWeekDays, localeTag, weekStartsOn, t);
        if (habit.selectedMonthDays) return formatMonthDaysDisplay(habit.selectedMonthDays, t, habit.monthInterval);
        return t('everyday');
    }, [habit, localeTag, weekStartsOn, t]);

    const weekDayLabels = useMemo(
        () => rotateWeekDays(
            [t('sunday'), t('monday'), t('tuesday'), t('wednesday'), t('thursday'), t('friday'), t('saturday'),],
            weekStartsOn
        ),
        [t, weekStartsOn]
    );

    const streakDays = useMemo(
        () => (habit
            ? getStreakDays(habit, habitLogs, relapseLogs, todayKey, weekStartsOn)
            : { days: new Map(), todayPending: false }),
        [habit, habitLogs, relapseLogs, todayKey, weekStartsOn]
    );

    const getDayInfo = useCallback((date: Date): DayInfo => {
        const dateKey = formatDateKey(date);
        const streak = streakDays.days.get(dateKey);
        if (streak || !habit) return { dotColor: 'transparent', streak };
        if (dateKey === todayKey && streakDays.todayPending) return { dotColor: 'transparent', streakPending: true };
        const isRelapse = habit.type === 'Quit a habit'
            && getHabitDayStatus(habit, dateKey, habitLogs, relapseLogs, todayKey) === 'missed';
        return { dotColor: 'transparent', numberColor: isRelapse ? colors.danger : undefined };
    }, [habit, habitLogs, relapseLogs, todayKey, colors, streakDays]);

    const [isFormVisible, setIsFormVisible] = useState(false);
    const [formSession, setFormSession] = useState(0);

    const openEditForm = useCallback(() => {
        setFormSession((n) => n + 1);
        setIsFormVisible(true);
    }, []);

    const handleCloseForm = useCallback(() => setIsFormVisible(false), []);

    const handleSaveEdit = useCallback((draft: HabitDraft) => {
        if (!habit) return;
        saveHabitDraft(draft, todayKey, habit.id);
        setIsFormVisible(false);
        if (draft.type === 'Task') router.back();
    }, [habit, todayKey]);

    const [isScoreInfoVisible, setIsScoreInfoVisible] = useState(false);
    const openScoreInfo = useCallback(() => setIsScoreInfoVisible(true), []);
    const closeScoreInfo = useCallback(() => setIsScoreInfoVisible(false), []);

    const handleSelectDate = useCallback((date: Date) => {
        router.dismissTo({ pathname: '/', params: { date: formatDateKey(date) } });
    }, []);

    const quoteIndex = habit ? getQuitQuoteIndex(habit, todayKey) : null;
    const description = quoteIndex === null ? habit?.description : t(QUIT_QUOTE_KEYS[quoteIndex]);
    const iconBackground = habit ? mixColors(colors.surface, habit.color, 0.15) : colors.fill;

    const statCards = stats
        ? [
            {
                key: 'current',
                value: String(stats.streaks.current),
                label: t('currentStreakTitle'),
                isRecord: stats.streaks.current > 0 && stats.streaks.current === stats.streaks.best,
                onPress: undefined,
            },
            {
                key: 'best',
                value: String(stats.streaks.best),
                label: t('bestStreakTitle'),
                isRecord: stats.streaks.best > 0,
                onPress: undefined,
            },
            {
                key: 'score',
                value: `${stats.score.percent}%`,
                label: t('scoreTitle'),
                isRecord: false,
                onPress: openScoreInfo,
            },
        ]
        : [];

    return (
        <>
            <Stack.Screen
                options={{
                    headerShown: true,
                    title: t('habitDetailsTitle'),
                    headerTitleAlign: 'center',
                    headerStyle: { backgroundColor: colors.surface },
                    headerShadowVisible: false,
                    headerTintColor: colors.text,
                    headerTitleStyle: { fontFamily: FONTS.bold },
                    headerRight: () => (
                        <Pressable
                            onPress={openEditForm}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel={t('edit')}
                        >
                            <Ionicons name="pencil-outline" size={22} color={colors.text} />
                        </Pressable>
                    ),
                }}
            />
            {habit && (
                <ScrollView style={styles.container} contentContainerStyle={styles.content}>
                    <View style={styles.heroGroup}>
                        <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
                            <Ionicons
                                name={habit.icon as keyof typeof Ionicons.glyphMap}
                                size={34}
                                color={habit.color}
                            />
                        </View>
                        <Text style={styles.title}>{habit.title}</Text>
                        {description ? (
                            <View style={styles.descriptionRow}>
                                <Ionicons
                                    name={habit.type === 'Quit a habit' ? 'chatbubble-ellipses-outline' : 'document-text-outline'}
                                    size={16}
                                    color={colors.textSecondary}
                                    style={styles.descriptionIcon}
                                />
                                <Text style={styles.description}>{description}</Text>
                            </View>
                        ) : null}
                    </View>
                    <View style={styles.daysPill}>
                        <Text style={styles.daysText}>{daysText}</Text>
                    </View>

                    <View style={styles.statsRow}>
                        {statCards.map((card) => (
                            <Pressable
                                key={card.key}
                                onPress={card.onPress}
                                disabled={!card.onPress}
                                accessibilityRole={card.onPress ? 'button' : undefined}
                                style={({ pressed }) => [styles.statCard, pressed && styles.statCardPressed]}
                            >
                                {card.onPress ? (
                                    <Ionicons
                                        name="information-circle-outline"
                                        size={16}
                                        color={colors.textMuted}
                                        style={styles.statInfoIcon}
                                    />
                                ) : null}
                                <Text style={[styles.statValue, card.isRecord && styles.statValueRecord]}>
                                    {card.value}
                                </Text>
                                <Text style={styles.statLabel}>{card.label}</Text>
                            </Pressable>
                        ))}
                    </View>

                    <View style={styles.calendarCard}>
                        <MonthCalendar
                            weekDayLabels={weekDayLabels}
                            weekStartsOn={weekStartsOn}
                            locale={localeTag}
                            todayKey={todayKey}
                            showDots={false}
                            getDayInfo={getDayInfo}
                            onSelectDate={handleSelectDate}
                        />
                    </View>
                </ScrollView>
            )}
            {habit && (
                <HabitFormModal
                    visible={isFormVisible}
                    sessionKey={formSession}
                    habit={habit}
                    onClose={handleCloseForm}
                    onSave={handleSaveEdit}
                />
            )}
            {stats && (
                <ScoreInfoModal
                    visible={isScoreInfoVisible}
                    percent={stats.score.percent}
                    daysToMax={stats.score.daysToMax}
                    onClose={closeScoreInfo}
                />
            )}
        </>
    );
}

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.surface,
        },
        content: {
            alignItems: 'center',
            gap: 14,
            paddingHorizontal: 16,
            paddingTop: 24,
            paddingBottom: 32,
        },
        iconBox: {
            width: 64,
            height: 64,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 2,
        },
        title: {
            fontFamily: FONTS.extraBold,
            fontSize: 21,
            color: colors.text,
            textAlign: 'center',
        },
        daysPill: {
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 999,
            paddingVertical: 2,
            paddingHorizontal: 10,
        },
        daysText: {
            fontFamily: FONTS.semiBold,
            fontSize: 12,
            color: colors.textSecondary,
            textAlign: 'center',
        },
        statsRow: {
            alignSelf: 'stretch',
            flexDirection: 'row',
            gap: 10,
        },
        statCard: {
            flex: 1,
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            paddingBottom: 4,
        },
        statCardPressed: {
            opacity: 0.7,
        },
        statInfoIcon: {
            position: 'absolute',
            top: 8,
            right: 8,
        },
        statValue: {
            fontFamily: FONTS.extraBold,
            fontSize: 26,
            color: colors.text,
            fontVariant: ['tabular-nums'],
        },
        statValueRecord: {
            color: colors.primary,
        },
        statLabel: {
            fontFamily: FONTS.semiBold,
            fontSize: 13,
            color: colors.textSecondary,
            textAlign: 'center',
        },
        heroGroup: {
            alignSelf: 'stretch',
            alignItems: 'center',
            gap: 4,
        },
        descriptionRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 6,
            paddingHorizontal: 8,
        },
        descriptionIcon: {
            marginTop: 2,
        },
        description: {
            flexShrink: 1,
            fontFamily: FONTS.regular,
            fontSize: 14,
            lineHeight: 20,
            color: colors.textSecondary,
        },
        calendarCard: {
            alignSelf: 'stretch',
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 16,
            paddingVertical: 12,
            paddingHorizontal: 10,
        },
    });