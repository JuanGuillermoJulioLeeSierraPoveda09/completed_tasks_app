import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';
import StreakFlame from './StreakFlame';
import StreakStripes from './StreakStripes';

const NODE = 34;
const MARKER = 40;
const TRACK = 22;

const StreakGoalCard = React.memo<{
    streak: number;
    goal: number;
    progress: number;
    isTodayLogged: boolean;
}>(({ streak, goal, progress, isTodayLogged }) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const hasStarted = streak > 0;
    const percent = `${progress * 100}%` as const;

    return (
        <View style={styles.card}>
            <View style={styles.textRow}>
                <Text style={styles.day}>
                    {hasStarted ? t('streakGoalDay', { day: streak }) : t('streakStartToday')}
                </Text>
                {hasStarted && <Text style={styles.cheer}>{t('keepItUp')}</Text>}
            </View>

            <View style={styles.bar}>
                <View style={styles.track} />
                <View style={[styles.fill, { width: percent }]}>
                    <StreakStripes height={TRACK} />
                </View>

                <View style={[styles.node, styles.endNode]}>
                    <Text style={styles.goalText}>{goal}</Text>
                </View>
                <View style={[styles.marker, { left: percent, marginLeft: -(MARKER / 2) * progress }]}>
                    <StreakFlame lit={isTodayLogged} height={26} />
                </View>
            </View>
        </View>
    );
});

const createStyles = (colors: ThemeColors) =>
    StyleSheet.create({
        card: {
            backgroundColor: colors.surface,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            boxShadow: colors.cardShadow,
            paddingHorizontal: 18,
            paddingTop: 18,
            paddingBottom: 22,
        },
        textRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 14,
        },
        day: {
            fontSize: 20,
            fontFamily: FONTS.extraBold,
            color: colors.text,
        },
        cheer: {
            fontSize: 14,
            fontFamily: FONTS.bold,
            color: colors.textSecondary,
        },
        bar: {
            height: NODE,
            marginRight: NODE / 2,
        },
        track: {
            position: 'absolute',
            left: 0,
            right: 0,
            top: (NODE - TRACK) / 2,
            height: TRACK,
            borderTopLeftRadius: TRACK / 2,
            borderBottomLeftRadius: TRACK / 2,
            backgroundColor: colors.fill,
        },
        fill: {
            position: 'absolute',
            left: 0,
            top: (NODE - TRACK) / 2,
            height: TRACK,
            borderTopLeftRadius: TRACK / 2,
            borderBottomLeftRadius: TRACK / 2,
            backgroundColor: colors.flame,
            overflow: 'hidden',
        },
        node: {
            position: 'absolute',
            top: 0,
            width: NODE,
            height: NODE,
            borderRadius: NODE / 2,
            borderWidth: 2,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
        },
        endNode: {
            right: -NODE / 2,
        },
        goalText: {
            fontSize: 13,
            fontFamily: FONTS.extraBold,
            color: colors.textSecondary,
        },
        marker: {
            position: 'absolute',
            top: (NODE - MARKER) / 2,
            width: MARKER,
            height: MARKER,
            borderRadius: MARKER / 2,
            backgroundColor: colors.surfaceElevated,
            boxShadow: colors.flameShadow,
            alignItems: 'center',
            justifyContent: 'center',
        },
    });

export default StreakGoalCard;