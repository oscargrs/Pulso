import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#F7F8FA',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E6E8EC',
    textSecondary: '#5F6670',
    border: '#E1E4E8',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    agua: '#0EA5E9',
    peso: '#8B5CF6',
    comida: '#EA580C',
    proteina: '#DC2626',
    carbo: '#CA8A04',
    gordura: '#2563EB',
    sucesso: '#16A34A',
    perigo: '#DC2626',
  },
  dark: {
    text: '#F2F4F7',
    background: '#0B0D10',
    backgroundElement: '#171A1F',
    backgroundSelected: '#262A31',
    textSecondary: '#A3AAB4',
    border: '#2A2F37',
    primary: '#60A5FA',
    onPrimary: '#0B0D10',
    agua: '#38BDF8',
    peso: '#A78BFA',
    comida: '#FB923C',
    proteina: '#F87171',
    carbo: '#FACC15',
    gordura: '#60A5FA',
    sucesso: '#4ADE80',
    perigo: '#F87171',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { pequeno: 10, medio: 16, grande: 24 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
