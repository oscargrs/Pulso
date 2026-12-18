import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Heroi, NivelHeroi, NumeroHeroi, RotulosHeroi } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarInteiro } from '@/lib/numeros';

import type { Macros } from './dados';

type Meta = { kcal: number; estimada: boolean } | null;

const MACROS: { chave: keyof Omit<Macros, 'kcal'>; rotulo: string }[] = [
  { chave: 'proteina_g', rotulo: 'Proteína' },
  { chave: 'carbo_g', rotulo: 'Carbo' },
  { chave: 'gordura_g', rotulo: 'Gordura' },
];

/** Painel da Comida (coral e rosa): calorias de hoje, a meta e os macros numa linha. */
export function HeroiComida({
  total,
  meta,
  rotulo = 'Hoje',
  children,
}: {
  total: Macros;
  meta: Meta;
  /** Texto do canto esquerdo (na tela Hoje vira "Comida hoje") */
  rotulo?: string;
  /** Algo a mais no fim do painel, como um botão */
  children?: ReactNode;
}) {
  const tema = useTheme();
  const kcal = Math.round(total.kcal);
  const diferenca = meta ? meta.kcal - kcal : 0;

  return (
    <Heroi tom="comida">
      <RotulosHeroi
        esquerda={meta?.estimada ? `${rotulo} · meta estimada` : rotulo}
        direita={
          meta
            ? diferenca >= 0
              ? `Faltam ${formatarInteiro(diferenca)} kcal`
              : `${formatarInteiro(-diferenca)} kcal acima`
            : undefined
        }
      />
      <NumeroHeroi
        valor={formatarInteiro(kcal)}
        complemento={meta ? `de ${formatarInteiro(meta.kcal)} kcal` : 'kcal'}
      />
      {meta ? <NivelHeroi fracao={meta.kcal > 0 ? kcal / meta.kcal : 0} /> : null}
      <View style={estilos.macros}>
        {MACROS.map((m) => (
          <View key={m.chave} style={estilos.macro}>
            <ThemedText style={[estilos.macroValor, { color: tema.onHeroi }]}>
              {formatarInteiro(total[m.chave])} g
            </ThemedText>
            <ThemedText type="small" style={{ color: tema.onHeroiSuave }}>
              {m.rotulo}
            </ThemedText>
          </View>
        ))}
      </View>
      {children}
    </Heroi>
  );
}

const estilos = StyleSheet.create({
  macros: { flexDirection: 'row', gap: Spacing.two },
  macro: { flex: 1, gap: 2 },
  macroValor: { fontSize: 18, lineHeight: 23, fontWeight: 600, fontVariant: ['tabular-nums'] },
});
