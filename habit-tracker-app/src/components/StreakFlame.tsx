import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';

const FLAME = 'M13.5 2c-.5 3.5 5 6 5 12.5a6.5 6.5 0 0 1-13 0c0-3.6 2.2-5.6 3.8-6.8 0 2 1 3.3 2.2 3.3-.6-3.4-.1-6.4 2-9z';
const INNER_TRANSFORM = 'translate(12 19.6) scale(-0.5 0.5) translate(-12 -21)';
const VIEW_BOX = '5.5 2 13 19';
const ASPECT = 13 / 19;

export const FLAME_OUTER = '#FF8A1F';
export const FLAME_INNER = '#FFD23F';
const OFF_LIGHT = { outer: '#D1D5DB', inner: '#F3F4F6' };
const OFF_DARK = { outer: '#4B524F', inner: '#2E3331' };

const StreakFlame = React.memo<{
  lit: boolean;
  height?: number;
  outerColor?: string;
  innerColor?: string;
}>(({ lit, height = 16, outerColor, innerColor }) => {
  const { isDark } = useTheme();
  const off = isDark ? OFF_DARK : OFF_LIGHT;
  const outer = outerColor ?? (lit ? FLAME_OUTER : off.outer);
  const inner = innerColor ?? (lit ? FLAME_INNER : off.inner);
  return (
    <Svg width={height * ASPECT} height={height} viewBox={VIEW_BOX}>
      <Path d={FLAME} fill={outer} />
      <Path d={FLAME} fill={inner} transform={INNER_TRANSFORM} />
    </Svg>
  );
});

export default StreakFlame;
