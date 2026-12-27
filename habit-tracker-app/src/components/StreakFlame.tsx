import React from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';

const FLAME =
  'M55 18C58 16.5 60.5 18.5 61.5 22C66 33 80 42 80 62A30 30 0 0 1 20 62C20 50 25.5 41 33 35.5C35.5 33.8 37.5 35 37.5 37.5C37.5 43 40.5 46.5 45 46.5C45.5 35 49 23 55 18Z';
const INNER_TRANSFORM = 'translate(50 87) scale(-0.5 0.5) translate(-50 -92)';
const VIEW_BOX = '18 14 64 80';
const ASPECT = 64 / 80;

const StreakFlame = React.memo<{
  lit: boolean;
  height?: number;
  outerColor?: string;
  innerColor?: string;
}>(({ lit, height = 16, outerColor, innerColor }) => {
  const { colors } = useTheme();
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const outer = lit ? [colors.flameStart, colors.flameEnd] : [colors.flameOffStart, colors.flameOffEnd];
  const inner = lit
    ? [colors.flameInnerStart, colors.flameInnerEnd]
    : [colors.flameOffInnerStart, colors.flameOffInnerEnd];

  return (
    <Svg width={height * ASPECT} height={height} viewBox={VIEW_BOX}>
      <Defs>
        <LinearGradient id={`${id}outer`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={outer[0]} />
          <Stop offset="1" stopColor={outer[1]} />
        </LinearGradient>
        <LinearGradient id={`${id}inner`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={inner[0]} />
          <Stop offset="1" stopColor={inner[1]} />
        </LinearGradient>
      </Defs>
      <Path d={FLAME} fill={outerColor ?? `url(#${id}outer)`} />
      <Path d={FLAME} fill={innerColor ?? `url(#${id}inner)`} transform={INNER_TRANSFORM} />
    </Svg>
  );
});

export default StreakFlame;
