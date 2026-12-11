import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { FONTS } from "../../fonts";
import { type Habit } from "../../habitsStore";
import { useTheme } from "../theme/useTheme";
import type { ThemeColors } from "../theme/colors";
import { mixColors } from "../utils/color";

const DailyCheckInModal = React.memo<{
    visible: boolean;
    habits: Habit[];
    onConfirm: (cleanIds: string[], relapsedIds: string[]) => void;
}>(({ visible, habits, onConfirm }) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    
    const [checkedIds, setCheckedIds] = useState<string[]>([]);

    useEffect(() => {
        if (visible) setCheckedIds([]);
    }, [visible]);

    const toggle = (id: string) => {
        setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }

    const handleStart = () => {
        const cleanIds = habits.filter((h) => checkedIds.includes(h.id)).map((h) => h.id);
        const relapsedIds = habits.filter((h) => !checkedIds.includes(h.id)).map((h) => h.id);
        onConfirm(cleanIds, relapsedIds);
    };

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            statusBarTranslucent={true}
            onRequestClose={() => {}}
        >
            <View style={styles.overlay}>
                <Animated.View entering={FadeInUp.duration(300)} style={styles.card}>
                    <Text style={styles.title}>{t('checkInTitle')}</Text>
                    <Text style={styles.body}>{t('checkInBody')}</Text>

                    <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
                        {habits.map((habit) => {
                            const isChecked = checkedIds.includes(habit.id);
                            const iconBackground = mixColors(colors.surface, habit.color, 0.15);
                            return (
                                <Pressable
                                    key={habit.id}
                                    onPress={() => toggle(habit.id)}
                                    style={({ pressed }) => [styles.row, isChecked && styles.rowChecked, pressed && styles.rowPressed]}
                                >
                                    <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
                                        <Ionicons name={habit.icon as any} size={22} color={habit.color} />
                                    </View>
                                    <Text style={styles.rowTitle}>{habit.title}</Text>
                                    <View style={[styles.checkbox, isChecked && { backgroundColor: habit.color, borderColor: habit.color }]}>
                                        {isChecked && <Ionicons name="checkmark" size={16} color={colors.onPrimary} />}
                                    </View>
                                </Pressable>
                            );
                        })}
                    </ScrollView>

                    <Text style={styles.hint}>{t('checkInHint')}</Text>
                    <Pressable style={({ pressed }) => [styles.startButton, pressed && styles.rowPressed]} onPress={handleStart}>
                        <Text style={styles.startButtonText}>{t('startMyDay')}</Text>
                    </Pressable>
                </Animated.View>
            </View>
        </Modal>
    );
});

const createStyles = (colors: ThemeColors) => 
    StyleSheet.create({
        overlay: {
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
        },
        card: {
            width: '90%',
            maxHeight: '80%',
            backgroundColor: colors.surfaceElevated,
            borderRadius: 24,
            padding: 20,
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.1,
            shadowRadius: 20,
            elevation: 10,
        },
        title: {
            fontSize: 20,
            fontFamily: FONTS.extraBold,
            color: colors.text,
            marginBottom: 8,
            textAlign: 'center',
        },
        body: {
            fontSize: 14,
            fontFamily: FONTS.regular,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 16,
            lineHeight: 20,
        },
        list: {
            flexGrow: 0,
            flexShrink: 1,
        },
        listContent: {
            gap: 8,
        },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
        },
        rowChecked: {
            backgroundColor: colors.surfaceMuted,
        },
        rowPressed: {
            opacity: 0.6,
        },
        iconBox: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        rowTitle: {
            flex: 1,
            fontSize: 15,
            fontFamily: FONTS.bold,
            color: colors.text,
        },
        checkbox: {
            width: 26,
            height: 26,
            borderRadius: 8,
            borderWidth: 2,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
        },
        hint: {
            fontSize: 12,
            fontFamily: FONTS.regular,
            color: colors.textMuted,
            textAlign: 'center',
            marginVertical: 12,
        },
        startButton: {
            backgroundColor: colors.primary,
            paddingVertical: 14,
            borderRadius: 16,
            alignItems: 'center',
        },
        startButtonText: {
            color: colors.onPrimary,
            fontSize: 15,
            fontFamily: FONTS.bold,
        },
    });

export default DailyCheckInModal;