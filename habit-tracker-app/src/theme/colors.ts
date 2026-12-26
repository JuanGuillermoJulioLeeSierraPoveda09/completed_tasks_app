export const lightColors = {
    background: '#F9F9F7',
    surface: '#FFFFFF',
    surfaceMuted: '#F9FAFB',
    surfaceElevated: '#FFFFFF',
    fill: '#F3F4F6',
    border: '#E5E7EB',

    text: '#1F2937',
    textSecondary: '#6B7280',
    textMuted: '#9CA3AF',

    inverse: '#000000',
    onInverse: '#FFFFFF',

    primary: '#00B763',
    onPrimary: '#FFFFFF',
    primarySoft: '#E6F8EF',
    streakSoft: '#C3EEDA',
    onStreakSoft: '#00894A',

    flame: '#FF7A1A',
    flameStart: '#FFB02E',
    flameEnd: '#FF6B3D',
    onFlame: '#5A2A00',
    flameSoft: '#FFE9CF',
    heroTop: '#FFE3C2',
    heroMiddle: '#FFF3E4',

    inactive: '#E5E7EB',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#DC2626',
    onDanger: '#FFFFFF',
    dangerSoft: '#FEF2F2',
    dangerBorder: '#FEE2E2',

    overlay: 'rgba(0,0,0,0.5)',
    shadow: '#000000',
    cardBorder: 'transparent',
    cardShadow: '0 1px 2px rgba(16, 24, 40, 0.04), 0 6px 16px rgba(16, 24, 40, 0.06)',
};

export type ThemeColors = Record<keyof typeof lightColors, string>;

export const darkColors: ThemeColors = {
    background: '#121413',
    surface: '#1C1F1E',
    surfaceMuted: '#171A19',
    surfaceElevated: '#323735',
    fill: '#262A28',
    border: '#2E3331',

    text: '#F3F4F6',
    textSecondary: '#9CA3AF',
    textMuted: '#6B7280',

    inverse: '#FFFFFF',
    onInverse: '#111111',

    primary: '#00B763',
    onPrimary: '#FFFFFF',
    primarySoft: '#0F3324',
    streakSoft: '#0F3324',
    onStreakSoft: '#00B763',

    flame: '#FF7A1A',
    flameStart: '#FFB02E',
    flameEnd: '#FF6B3D',
    onFlame: '#5A2A00',
    flameSoft: '#3A2613',
    heroTop: '#33210F',
    heroMiddle: '#211A13',

    inactive: '#3A403D',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#F87171',
    onDanger: '#111111',
    dangerSoft: '#3A1A1A',
    dangerBorder: '#5A2323',

    overlay: 'rgba(0,0,0,0.65)',
    shadow: '#000000',
    cardBorder: '#262A28',
    cardShadow: '0 0 0 transparent',
};