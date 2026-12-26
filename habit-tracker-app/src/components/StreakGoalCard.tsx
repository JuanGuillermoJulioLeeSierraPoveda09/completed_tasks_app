import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';
import StreakFlame from './StreakFlame';

const NODE = 34;
const MARKER = 40;
const TRACK = 16;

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
                    <Svg width="100%" height="100%">
                        <Defs>
                            <LinearGradient id="goalFill" x1="0" y1="0" x2="1" y2="0">
                                <Stop offset="0" stopColor={colors.flameStart} />
                                <Stop offset="1" stopColor={colors.flameEnd} />
                            </LinearGradient>
                        </Defs>
                        <Rect width="100%" height="100%" fill="url(#goalFill)" />
                    </Svg>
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
            boxShadow: '0 4px 10px rgba(120, 60, 0, 0.18)',
            alignItems: 'center',
            justifyContent: 'center',
        },
    });

export default StreakGoalCard;