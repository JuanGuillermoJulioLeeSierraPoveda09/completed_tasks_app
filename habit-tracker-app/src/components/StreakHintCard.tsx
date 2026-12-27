import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { FONTS } from '../../fonts';
import { useTheme } from '../theme/useTheme';
import type { ThemeColors } from '../theme/colors';

const CARD_HEIGHT = 96;
const CHARACTER_WIDTH = 108;
const CENTER_X = 56;
const CENTER_Y = 52;
const RAY_COUNT = 9;
const RAY_LENGTH = 480;
const RAY_ANGLE = 14;

const pointAt = (degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  const x = CENTER_X + RAY_LENGTH * Math.cos(radians);
  const y = CENTER_Y + RAY_LENGTH * Math.sin(radians);
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
};

const RAYS = Array.from({ length: RAY_COUNT }, (_, i) => {
  const angle = (360 / RAY_COUNT) * i + 8;
  return `M${CENTER_X} ${CENTER_Y}L${pointAt(angle)}L${pointAt(angle + RAY_ANGLE)}z`;
}).join('');

const StreakHintCard = React.memo<{
  text: string;
  character?: React.ReactNode;
}>(({ text, character }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.card}>
      <View style={styles.background}>
        <Svg width="100%" height="100%" viewBox={`0 0 369 ${CARD_HEIGHT}`} preserveAspectRatio="xMinYMid slice">
          <Defs>
            <LinearGradient id="hintBackground" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.primary} />
              <Stop offset="1" stopColor={colors.primaryDark} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hintBackground)" />
          <Path d={RAYS} fill={colors.onPrimary} fillOpacity={0.08} />
        </Svg>
      </View>

      <View style={styles.character}>{character}</View>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: CARD_HEIGHT,
      marginTop: 32,
      paddingRight: 18,
    },
    background: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: 20,
      backgroundColor: colors.primary,
      overflow: 'hidden',
    },
    character: {
      width: CHARACTER_WIDTH,
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    text: {
      flex: 1,
      paddingVertical: 16,
      paddingLeft: 10,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: FONTS.bold,
      color: colors.onPrimary,
    },
  });

export default StreakHintCard;
