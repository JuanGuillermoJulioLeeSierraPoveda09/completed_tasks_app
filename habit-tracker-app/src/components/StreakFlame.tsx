import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';

const FLAME =
  'M55 18C58 16.5 60.5 18.5 61.5 22C66 33 80 42 80 62A30 30 0 0 1 20 62C20 50 25.5 41 33 35.5C35.5 33.8 37.5 35 37.5 37.5C37.5 43 40.5 46.5 45 46.5C45.5 35 49 23 55 18Z';
const INNER_TRANSFORM = 'translate(50 87) scale(-0.5 0.5) translate(-50 -92)';
const VIEW_BOX = '18 14 64 80';
const ASPECT = 64 / 80;
const GLOW_VIEW_BOX = '0 4 100 100';

const HIGHLIGHTS = [
  { d: 'M56.5 24C55 29 54 34 54 39', opacity: 0.75, width: 3.2 },
  { d: 'M32.5 40.5C30.5 42.5 29 45 28.2 48', opacity: 0.6, width: 2.4 },
  { d: 'M25.5 55C24.5 60 25 66 27.5 71', opacity: 0.35, width: 2.4 },
  { d: 'M44 68C43.2 71 43.4 74 44.8 77', opacity: 0.55, width: 1.8 },
];

const SPARKS = [
  { x: 30, y: 30, r: 0.9 },
  { x: 74, y: 30, r: 0.7 },
  { x: 84, y: 58, r: 0.8 },
  { x: 16, y: 70, r: 0.7 },
  { x: 22, y: 24, r: 0.5 },
  { x: 80, y: 80, r: 0.6 },
  { x: 68, y: 14, r: 0.5 },
];

export const FLAME_OUTER = '#FF8A1F';
export const FLAME_INNER = '#FFD23F';

type Palette = { outer: [string, string, string]; inner: [string, string, string] };

const LIT: Palette = {
  outer: ['#FFB451', FLAME_OUTER, '#EE620C'],
  inner: ['#FFF3A6', FLAME_INNER, '#FFB300'],
};
const OFF_LIGHT: Palette = {
  outer: ['#E5E7EB', '#D1D5DB', '#B8BCC3'],
  inner: ['#FFFFFF', '#F3F4F6', '#E5E7EB'],
};
const OFF_DARK: Palette = {
  outer: ['#5A615E', '#4B524F', '#3F4542'],
  inner: ['#3A403D', '#2E3331', '#272B29'],
};

const StreakFlame = React.memo<{
  lit: boolean;
  height?: number;
  outerColor?: string;
  innerColor?: string;
  glow?: boolean;
}>(({ lit, height = 16, outerColor, innerColor, glow = false }) => {
  const { isDark } = useTheme();
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const flat = outerColor !== undefined || innerColor !== undefined;
  const palette = lit ? LIT : isDark ? OFF_DARK : OFF_LIGHT;
  const showGlow = glow && lit && !flat;
  const highlightScale = lit ? 1 : 0.5;

  if (flat) {
    return (
      <Svg width={height * ASPECT} height={height} viewBox={VIEW_BOX}>
        <Path d={FLAME} fill={outerColor ?? palette.outer[1]} />
        <Path d={FLAME} fill={innerColor ?? palette.inner[1]} transform={INNER_TRANSFORM} />
      </Svg>
    );
  }

  return (
    <Svg
      width={showGlow ? height : height * ASPECT}
      height={height}
      viewBox={showGlow ? GLOW_VIEW_BOX : VIEW_BOX}
    >
      <Defs>
        <RadialGradient id={`${id}o`} cx="45%" cy="62%" r="62%">
          <Stop offset="0" stopColor={palette.outer[0]} />
          <Stop offset="0.55" stopColor={palette.outer[1]} />
          <Stop offset="1" stopColor={palette.outer[2]} />
        </RadialGradient>
        <RadialGradient id={`${id}i`} cx="50%" cy="68%" r="65%">
          <Stop offset="0" stopColor={palette.inner[0]} />
          <Stop offset="0.6" stopColor={palette.inner[1]} />
          <Stop offset="1" stopColor={palette.inner[2]} />
        </RadialGradient>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.6" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.16} />
        </LinearGradient>
        {showGlow && (
          <RadialGradient id={`${id}g`} cx="50%" cy="56%" r="50%">
            <Stop offset="0" stopColor={FLAME_OUTER} stopOpacity={0.55} />
            <Stop offset="0.55" stopColor={FLAME_OUTER} stopOpacity={0.15} />
            <Stop offset="1" stopColor={FLAME_OUTER} stopOpacity={0} />
          </RadialGradient>
        )}
      </Defs>
      {showGlow && <Circle cx={50} cy={58} r={48} fill={`url(#${id}g)`} />}
      <Path d={FLAME} fill={`url(#${id}o)`} />
      <Path d={FLAME} fill={`url(#${id}s)`} />
      <Path d={FLAME} fill={`url(#${id}i)`} transform={INNER_TRANSFORM} />
      {HIGHLIGHTS.map((h) => (
        <Path
          key={h.d}
          d={h.d}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={h.opacity * highlightScale}
          strokeWidth={h.width}
          strokeLinecap="round"
        />
      ))}
      {showGlow &&
        SPARKS.map((s) => (
          <Circle key={`${s.x}-${s.y}`} cx={s.x} cy={s.y} r={s.r} fill="#FFC14D" />
        ))}
    </Svg>
  );
});

export default StreakFlame;
