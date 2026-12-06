import React, { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Trans, useTranslation } from 'react-i18next';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

const ScoreInfoModal = React.memo<{
  visible: boolean;
  percent: number;
  daysToMax: number;
  onClose: () => void;
}>(({ visible, percent, daysToMax, onClose }) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Animated.View entering={FadeIn.duration(100)} style={styles.card}>
          <Pressable style={styles.cardContent}>
            <View style={styles.iconWrapper}>
              <Ionicons name="trending-up" size={30} color={colors.primary} />
            </View>
            <Text style={styles.title}>{t('scoreTitle')}</Text>
            <Text style={styles.percent}>{percent}%</Text>
            <Text style={styles.body}>{t('scoreInfoWhat')}</Text>
            <Text style={styles.body}>{t('scoreInfoHow')}</Text>

            <View style={styles.remainingBox}>
              <Text style={styles.remainingText}>
                {daysToMax === 0 ? (
                  t('scoreInfoAtMax')
                ) : (
                  <Trans
                    i18nKey={daysToMax === 1 ? 'scoreInfoRemainingOne' : 'scoreInfoRemaining'}
                    values={{ count: daysToMax }}
                    components={{ bold: <Text style={styles.remainingBold} /> }}
                  />
                )}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
              onPress={onClose}
            >
              <Text style={styles.closeButtonText}>{t('gotIt')}</Text>
            </Pressable>
          </Pressable>
        </Animated.View>
      </Pressable>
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
      width: '85%',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 24,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 10,
    },
    cardContent: {
      padding: 24,
      alignItems: 'center',
    },
    iconWrapper: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    title: {
      fontSize: 20,
      fontFamily: FONTS.extraBold,
      color: colors.text,
      textAlign: 'center',
    },
    percent: {
      fontSize: 15,
      fontFamily: FONTS.bold,
      color: colors.primary,
      marginTop: 2,
      marginBottom: 14,
    },
    body: {
      fontSize: 14,
      fontFamily: FONTS.regular,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 8,
    },
    remainingBox: {
      alignSelf: 'stretch',
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginTop: 8,
      marginBottom: 20,
    },
    remainingText: {
      fontSize: 14,
      fontFamily: FONTS.semiBold,
      color: colors.text,
      textAlign: 'center',
      lineHeight: 20,
    },
    remainingBold: {
      fontFamily: FONTS.extraBold,
      color: colors.primary,
    },
    closeButton: {
      alignSelf: 'stretch',
      paddingVertical: 14,
      borderRadius: 16,
      alignItems: 'center',
      backgroundColor: colors.primary,
    },
    closeButtonPressed: {
      opacity: 0.8,
    },
    closeButtonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontFamily: FONTS.bold,
    },
  });

export default ScoreInfoModal;
