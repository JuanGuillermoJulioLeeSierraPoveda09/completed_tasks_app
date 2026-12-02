import { useEffect, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useHabitsStore } from "../../habitsStore";
import { useTheme } from "../../src/theme/useTheme";
import type { ThemeColors } from "../../src/theme/colors";
import { FONTS } from "../../fonts";

export default function HabitDetailScreen() {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { id } = useLocalSearchParams<{ id: string }>();
    const habit = useHabitsStore((s) => s.habits.find((h) => h.id === id));

    useEffect(() => {
        if (habit) return;
        if (router.canGoBack()) router.back();
        else router.replace('/');
    }, [habit]);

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
                            onPress={() => {}}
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
                    <Text style={styles.placeholder}>{habit.title}</Text>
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
            padding: 16,
            paddingBottom: 32,
            alignItems: 'center',
        },
        placeholder: {
            fontFamily: FONTS.extraBold,
            fontSize: 21,
            color: colors.text,
        },
    });