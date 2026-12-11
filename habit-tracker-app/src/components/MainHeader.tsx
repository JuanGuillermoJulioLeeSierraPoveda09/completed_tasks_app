import React, { useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';
import StreakFlame from './StreakFlame';

const STREAK_FONT_SIZE = 18;
const FLAME_HEIGHT = Math.round(STREAK_FONT_SIZE * 1.1);

const MainHeader = React.memo<{
  dateText: string;
  isTodayLogged: boolean;
  streak: number;
  onDatePress: () => void;
  onStreakPress: () => void;
  onSettingsPress: () => void;
}>(({ dateText, isTodayLogged, streak, onDatePress, onStreakPress, onSettingsPress }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.navbar}>
      <TouchableOpacity style={styles.dateSelector} onPress={onDatePress}>
        <Text style={styles.dateText}>{dateText}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.text} />
      </TouchableOpacity>

      <View style={styles.rightActions}>
        <TouchableOpacity style={styles.streakBadge} onPress={onStreakPress}>
          <StreakFlame lit={isTodayLogged} height={FLAME_HEIGHT} />
          <Text style={styles.streakText}>{streak}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.settingsButton} onPress={onSettingsPress}>
          <Ionicons name="settings-outline" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    navbar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    dateSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dateText: { fontSize: 22, fontFamily: FONTS.extraBold, color: colors.text },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 36,
      paddingHorizontal: 13,
      borderRadius: 18,
      borderWidth: 1,
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
    rightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
    },
    streakText: { fontSize: STREAK_FONT_SIZE, fontFamily: FONTS.extraBold, color: colors.text },
    settingsButton: { padding: 4 },
  });

export default MainHeader;