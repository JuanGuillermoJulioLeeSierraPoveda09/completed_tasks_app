import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useHabitsStore, getQuitQuoteIndex } from "../../habitsStore";
import { useTheme } from "../../src/theme/useTheme";
import type { ThemeColors } from "../../src/theme/colors";
import { FONTS } from "../../fonts";
import { useTodayKey } from "../../src/hooks/useTodayKey";
import { useSettingsStore } from "../../src/stores/settingsStore";
import { getHabitStreaks, getHabitScore } from "../../src/utils/habitStats";
import { formatWeekDaysLong, formatMonthDaysDisplay } from "../../src/utils/frequency";
import { toLocaleTag } from "../../src/utils/locale";
import { QUIT_QUOTE_KEYS } from "../../src/constants/quitQuotes";

export default function HabitDetailScreen() {
    const { t, i18n } = useTranslation();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { id } = useLocalSearchParams<{ id: string }>();
    const habit = useHabitsStore((s) => s.habits.find((h) => h.id === id));
    const habitLogs = useHabitsStore((s) => s.habitLogs);
    const relapseLogs = useHabitsStore((s) => s.relapseLogs);
    const uncheckedLogs = useHabitsStore((s) => s.uncheckedLogs);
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
            streaks: getHabitStreaks(habit, habitLogs, relapseLogs, uncheckedLogs, todayKey),
            score: getHabitScore(habit, habitLogs, relapseLogs, uncheckedLogs, todayKey),
        };
    }, [habit, habitLogs, relapseLogs, uncheckedLogs, todayKey]);

    const daysText = useMemo(() => {
        if (!habit) return '';
        if (habit.selectedWeekDays) return formatWeekDaysLong(habit.selectedWeekDays, localeTag, weekStartsOn, t);
        if (habit.selectedMonthDays) return formatMonthDaysDisplay(habit.selectedMonthDays, t);
        return t('everyday');
    }, [habit, localeTag, weekStartsOn, t]);

    const quoteIndex = habit ? getQuitQuoteIndex(habit, todayKey) : null;
    const description = quoteIndex === null ? habit?.description : t(QUIT_QUOTE_KEYS[quoteIndex]);

    const statCards = stats
        ? [
            {
                key: 'current',
                value: String(stats.streaks.current),
                label: t('currentStreakTitle'),
                isRecord: stats.streaks.current > 0 && stats.streaks.current === stats.streaks.best,
            },
            {
                key: 'best',
                value: String(stats.streaks.best),
                label: t('bestStreakTitle'),
                isRecord: stats.streaks.best > 0,
            },
            {
                key: 'score',
                value: `${stats.score}%`,
                label: t('scoreTitle'),
                isRecord: false,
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
                            onPress={() => { }}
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
                    <View style={[styles.iconBox, { backgroundColor: habit.color + '15' }]}>
                        <Ionicons
                            name={habit.icon as keyof typeof Ionicons.glyphMap}
                            size={34}
                            color={habit.color}
                        />
                    </View>

                    <Text style={styles.title}>{habit.title}</Text>

                    <View style={styles.daysPill}>
                        <Text style={styles.daysText}>{daysText}</Text>
                    </View>

                    <View style={styles.statsRow}>
                        {statCards.map((card) => (
                            <View key={card.key} style={styles.statCard}>
                                <Text style={[styles.statValue, card.isRecord && styles.statValueRecord]}>
                                    {card.value}
                                </Text>
                                <Text style={styles.statLabel}>{card.label}</Text>
                            </View>
                        ))}
                    </View>

                    {description ? <Text style={styles.description}>{description}</Text> : null}
                </ScrollView>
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
            marginTop: 4,
        },
        statCard: {
            flex: 1,
            aspectRatio: 1,
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            padding: 6,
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
        description: {
            fontFamily: FONTS.regular,
            fontSize: 14,
            lineHeight: 21,
            color: colors.text,
            textAlign: 'center',
            marginHorizontal: 8,
        },
        placeholder: {
            fontFamily: FONTS.extraBold,
            fontSize: 21,
            color: colors.text,
        },
    });