import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Cartao, Destaque } from '@/components/ui';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarDecimal, formatarInteiro } from '@/lib/numeros';

import type { Macros } from './dados';

type Meta = { kcal: number; estimada: boolean } | null;

const MACROS: { chave: keyof Omit<Macros, 'kcal'>; rotulo: string; cor: ThemeColor }[] = [
  { chave: 'proteina_g', rotulo: 'Proteína', cor: 'proteina' },
  { chave: 'carbo_g', rotulo: 'Carboidrato', cor: 'carbo' },
  { chave: 'gordura_g', rotulo: 'Gordura', cor: 'gordura' },
];

export function CartaoResumo({ total, meta }: { total: Macros; meta: Meta }) {
  const tema = useTheme();
  const kcal = Math.round(total.kcal);
  const diferenca = meta ? meta.kcal - kcal : 0;

  return (
    <Cartao titulo="Hoje">
      <View style={estilos.linha}>
        <Destaque
          valor={`${formatarInteiro(kcal)} kcal`}
          rotulo={
            meta
              ? `de ${formatarInteiro(meta.kcal)} kcal${meta.estimada ? ' (meta estimada)' : ''}`
              : 'consumidas hoje'
          }
          cor="comida"
        />
        {meta ? (
          <ThemedText type="small" themeColor={diferenca >= 0 ? 'textSecondary' : 'perigo'}>
            {diferenca >= 0
              ? `Faltam ${formatarInteiro(diferenca)} kcal`
              : `${formatarInteiro(-diferenca)} kcal acima`}
          </ThemedText>
        ) : null}
      </View>

      {meta ? <BarraProgresso fracao={meta.kcal > 0 ? kcal / meta.kcal : 0} cor="comida" /> : null}

      {meta?.estimada ? (
        <ThemedText type="small" themeColor="textSecondary">
          Estimada pelo seu peso, altura e idade. Defina sua meta em Ajustes.
        </ThemedText>
      ) : null}
      {!meta ? (
        <ThemedText type="small" themeColor="textSecondary">
          Para ver uma meta, preencha altura, nascimento e sexo em Ajustes e registre seu peso.
        </ThemedText>
      ) : null}

      <View style={estilos.macros}>
        {MACROS.map((m) => (
          <View key={m.chave} style={estilos.macro}>
            <View style={estilos.macroTopo}>
              <View style={[estilos.ponto, { backgroundColor: tema[m.cor] }]} />
              <ThemedText type="small" themeColor="textSecondary">
                {m.rotulo}
              </ThemedText>
            </View>
            <ThemedText type="smallBold" style={{ color: tema[m.cor] }}>
              {formatarDecimal(total[m.chave])} g
            </ThemedText>
          </View>
        ))}
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  macros: { flexDirection: 'row', gap: Spacing.two },
  macro: { flex: 1, gap: Spacing.half },
  macroTopo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  ponto: { width: 8, height: 8, borderRadius: 4 },
});
