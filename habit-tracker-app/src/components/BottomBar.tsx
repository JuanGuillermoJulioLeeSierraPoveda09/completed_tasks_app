import React, { useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';
import { mixColors } from '../utils/color';

export const BOTTOM_BAR_HEIGHT = 64;
const BOTTOM_BAR_MARGIN = 12;
export const BOTTOM_BAR_SPACE = BOTTOM_BAR_HEIGHT + BOTTOM_BAR_MARGIN + 24;

const BottomBar = React.memo<{ onCreate: () => void; onMe: () => void }>(({ onCreate, onMe }) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const tabs: { key: string; icon: React.ComponentProps<typeof Ionicons>['name']; label: string; active?: boolean; onPress?: () => void }[] = [
    { key: 'menu', icon: 'grid', label: t('menu'), active: true },
    { key: 'analytics', icon: 'bar-chart-outline', label: t('analytics') },
    { key: 'me', icon: 'person-outline', label: t('me'), onPress: onMe },
  ];

  const fadeHeight = insets.bottom + BOTTOM_BAR_MARGIN + BOTTOM_BAR_HEIGHT;
  const solidFrom = ((BOTTOM_BAR_HEIGHT / 2) / fadeHeight) * 100;
  const fadeImage = `linear-gradient(to bottom, ${colors.background}00 0%, ${colors.background} ${solidFrom}%, ${colors.background} 100%)`;

  return (
    <>
      <View pointerEvents="none" style={[styles.fade, { height: fadeHeight, experimental_backgroundImage: fadeImage }]} />
      <View pointerEvents="box-none" style={[styles.floating, { bottom: insets.bottom + BOTTOM_BAR_MARGIN }]}>
        <View style={styles.pill}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={styles.tab}
              onPress={tab.onPress}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
            >
              <View style={[styles.tabInner, tab.active && styles.tabInnerActive]}>
                <Ionicons name={tab.icon} size={20} color={tab.active ? colors.primary : colors.textSecondary} />
                <Text style={[styles.tabText, tab.active && styles.tabTextActive]} numberOfLines={1}>
                  {tab.label}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.fab}
          onPress={onCreate}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('newHabit')}
        >
          <Ionicons name="add" size={30} color={colors.onPrimary} />
        </TouchableOpacity>
      </View>
    </>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    fade: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
    },
    floating: {
      position: 'absolute',
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    pill: {
      flex: 1,
      height: BOTTOM_BAR_HEIGHT,
      borderRadius: BOTTOM_BAR_HEIGHT / 2,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: mixColors(colors.surface, colors.primary, 0.4),
      boxShadow: `0 0 10px ${colors.primary}1A, 0 4px 12px rgba(0, 0, 0, 0.12)`,
    },
    tab: { flex: 1, alignItems: 'center' },
    tabInner: {
      height: 50,
      minWidth: 76,
      paddingHorizontal: 12,
      borderRadius: 25,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabInnerActive: { backgroundColor: mixColors(colors.surface, colors.primary, 0.16) },
    tabText: { fontSize: 11, fontFamily: FONTS.medium, color: colors.textSecondary, marginTop: 2, letterSpacing: 0.2 },
    tabTextActive: { fontFamily: FONTS.bold, color: colors.primary },
    fab: {
      width: BOTTOM_BAR_HEIGHT,
      height: BOTTOM_BAR_HEIGHT,
      borderRadius: BOTTOM_BAR_HEIGHT / 2,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: `0 0 12px ${colors.primary}40, 0 4px 10px rgba(0, 0, 0, 0.15)`,
    },
  });

export default BottomBar;
