import '@/global.css';

import { Platform } from 'react-native';

/**
 * Cores do Pulso. A identidade vem do azul da abertura (#208AEF): o painel azul da tela
 * Hoje e o azul de ação usam a mesma família. O fundo é um cinza levemente azulado, com
 * superfícies brancas por cima (grupos, como nos apps da Apple). Cores dos módulos
 * (água, comida, peso) só aparecem onde dizem algo.
 */
export const Colors = {
  light: {
    text: '#0E1726',
    background: '#F2F4F8',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E7EBF2',
    textSecondary: '#5A6476',
    border: '#E2E7EF',
    primary: '#1570DC',
    onPrimary: '#FFFFFF',
    /** Painel azul (degradê do topo à base) e o texto sobre ele */
    heroiTopo: '#2386F0',
    heroiBase: '#0A5EC4',
    onHeroi: '#FFFFFF',
    onHeroiSuave: 'rgba(255,255,255,0.82)',
    /** Painel da Comida: coral que puxa para o rosa (pôr do sol) */
    comidaTopo: '#FF8A5B',
    comidaBase: '#DB3A6E',
    /** Painel do Peso: violeta que puxa para o anil */
    pesoTopo: '#9A6BFF',
    pesoBase: '#4F3BD1',
    /** Painel da bike: verde-água que puxa para o petróleo */
    bikeTopo: '#25C9A0',
    bikeBase: '#0B7273',
    agua: '#0A7FD1',
    peso: '#6E47E0',
    comida: '#D93E66',
    proteina: '#DC2626',
    carbo: '#CA8A04',
    gordura: '#2563EB',
    sucesso: '#16803C',
    perigo: '#D42A2A',
  },
  dark: {
    text: '#EEF2F8',
    background: '#0A0D12',
    backgroundElement: '#161A22',
    backgroundSelected: '#252B36',
    textSecondary: '#9CA6B5',
    border: '#262C37',
    primary: '#5AA9FF',
    onPrimary: '#06121F',
    heroiTopo: '#1E78DC',
    heroiBase: '#0B4FA6',
    onHeroi: '#FFFFFF',
    onHeroiSuave: 'rgba(255,255,255,0.8)',
    comidaTopo: '#E8724A',
    comidaBase: '#B02D5C',
    pesoTopo: '#8456F0',
    pesoBase: '#3F2DB0',
    bikeTopo: '#1AA886',
    bikeBase: '#095A5C',
    agua: '#45B4F5',
    peso: '#A88BFA',
    comida: '#F27299',
    proteina: '#F87171',
    carbo: '#FACC15',
    gordura: '#60A5FA',
    sucesso: '#4ADE80',
    perigo: '#F87171',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Fonte arredondada e encorpada, só para títulos e números grandes */
export const FonteTitulo = 'Nunito_800ExtraBold';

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

export const Radius = { pequeno: 12, medio: 16, grande: 20 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
