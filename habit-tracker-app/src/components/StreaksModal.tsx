import React, { useCallback, useMemo } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { computeStreakStats, formatDateKey, parseDateKey } from '../../habitsStore';
import MonthCalendar, { type DayInfo } from './MonthCalendar';
import StreakFlame from './StreakFlame';
import StreakGoalCard from './StreakGoalCard';
import StreakHintCard from './StreakHintCard';
import { FONTS } from '../../fonts';
import { getStreakGoal } from '../utils/streakGoal';
import type { WeekStart } from '../stores/settingsStore';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

const GLOW_SIZE = 210;

const StreaksModal = React.memo<{
  visible: boolean;
  stats: ReturnType<typeof computeStreakStats>;
  weekDayLabels: string[];
  weekStartsOn: WeekStart;
  locale: string;
  todayKey: string;
  getDayProgress: (date: Date) => { total: number; done: number };
  onSelectDate: (date: Date) => void;
  onClose: () => void;
}>(({ visible, stats, weekDayLabels, weekStartsOn, locale, todayKey, getDayProgress, onSelectDate, onClose }) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const streak = stats.loggedCurrent;
  const { goal, progress } = getStreakGoal(streak);

  const isLogged = useMemo(() => {
    const cache = new Map<string, boolean>();
    return (date: Date) => {
      const key = formatDateKey(date);
      if (key > todayKey) return false;
      let logged = cache.get(key);
      if (logged === undefined) {
        logged = getDayProgress(date).done > 0;
        cache.set(key, logged);
      }
      return logged;
    };
  }, [getDayProgress, todayKey]);

  const getDayInfo = useCallback(
    (date: Date): DayInfo => {
      if (!isLogged(date)) return { dotColor: 'transparent' };
      const previous = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
      const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      return {
        dotColor: 'transparent',
        streak: {
          done: true,
          fullWeek: true,
          isCurrentEnd: false,
          joinLeft: isLogged(previous),
          joinRight: isLogged(next),
        },
      };
    },
    [isLogged]
  );

  const isTodayLogged = isLogged(parseDateKey(todayKey));
  const showKeepHint = streak > 0 && !isTodayLogged && getDayProgress(parseDateKey(todayKey)).total > 0;
  const hintKey = streak === 0 ? 'streakZeroHint' : showKeepHint ? 'streakKeepHint' : null;
  const heroTop = isTodayLogged ? colors.heroTop : colors.fill;
  const heroMiddle = isTodayLogged ? colors.heroMiddle : colors.background;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent={true} onRequestClose={onClose}>
      <View style={styles.screen}>
        <Svg style={styles.background} width="100%" height={330}>
          <Defs>
            <LinearGradient id="streaksBackground" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={heroTop} />
              <Stop offset="0.5" stopColor={heroMiddle} />
              <Stop offset="1" stopColor={colors.background} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#streaksBackground)" />
        </Svg>

        <SafeAreaView style={styles.safeArea}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.title}>{t('myStreaks')}</Text>
              <View style={styles.headerSpacer} />
            </View>
            <View style={styles.hero}>
              <View style={styles.heroText}>
                <Text style={[styles.streakNumber, !isTodayLogged && styles.streakNumberOff]}>
                  {streak}
                </Text>
                <Text style={styles.streakLabel}>{t(streak === 1 ? 'streakDayLabel' : 'streakDaysLabel')}</Text>
              </View>
              <View>
                {isTodayLogged && (
                  <Svg style={styles.glow} width={GLOW_SIZE} height={GLOW_SIZE}>
                    <Defs>
                      <RadialGradient id="flameGlow" cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor={colors.flameStart} stopOpacity={0.38} />
                        <Stop offset="1" stopColor={colors.flameStart} stopOpacity={0} />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#flameGlow)" />
                  </Svg>
                )}
                <StreakFlame lit={isTodayLogged} height={144} />
              </View>
            </View>

            {hintKey && <StreakHintCard text={t(hintKey)} />}

            <Text style={styles.sectionTitle}>{t('calendar')}</Text>
            <View style={[styles.card, styles.calendarCard]}>
              <MonthCalendar
                weekDayLabels={weekDayLabels}
                weekStartsOn={weekStartsOn}
                locale={locale}
                todayKey={todayKey}
                showDots={false}
                getDayInfo={getDayInfo}
                onSelectDate={onSelectDate}
              />
            </View>

            <Text style={styles.sectionTitle}>{t('streakGoal')}</Text>
            <StreakGoalCard streak={streak} goal={goal} progress={progress} isTodayLogged={isTodayLogged} />

            <Text style={styles.sectionTitle}>{t('rewards')}</Text>
            <View style={[styles.card, styles.rewardCard]}>
              <View style={styles.lockBox}>
                <Ionicons name="lock-closed" size={28} color={colors.flame} />
              </View>
              <Text style={styles.rewardText}>{t('rewardLocked', { days: goal })}</Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    background: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    safeArea: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 12,
    },
    closeButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surface,
      boxShadow: colors.cardShadow,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 17,
      fontFamily: FONTS.bold,
      color: colors.text
    },
    headerSpacer: {
      width: 44
    },
    content: {
      paddingHorizontal: 18,
      paddingBottom: 40
    },
    hero: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingLeft: 6,
      paddingRight: 14,
    },
    heroText: {
      flexShrink: 1,
    },
    streakNumber: {
      fontSize: 92,
      lineHeight: 104,
      letterSpacing: -3,
      fontFamily: FONTS.extraBold,
      color: colors.flame,
    },
    streakNumberOff: {
      color: colors.textMuted,
    },
    streakLabel: {
      fontSize: 20,
      fontFamily: FONTS.extraBold,
      color: colors.text,
    },
    glow: {
      position: 'absolute',
      left: -48,
      top: -32,
    },
    sectionTitle: {
      fontSize: 17,
      fontFamily: FONTS.extraBold,
      color: colors.text,
      marginTop: 26,
      marginBottom: 12,
      marginLeft: 4,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      boxShadow: colors.cardShadow,
    },
    calendarCard: {
      paddingVertical: 16,
      paddingHorizontal: 14,
    },
    rewardCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      padding: 16,
    },
    lockBox: {
      width: 60,
      height: 60,
      borderRadius: 18,
      backgroundColor: colors.flameSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rewardText: {
      flex: 1,
      fontSize: 14,
      lineHeight: 21,
      fontFamily: FONTS.semiBold,
      color: colors.text,
    },
  });

export default StreaksModal;