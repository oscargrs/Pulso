import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DIAS_SEMANA, DIAS_SEMANA_LONGOS } from '@/lib/datas';

import { variacaoPorDiaSemana, type PontoDiario } from './dados';
import { formatarVariacao } from './formato';

/** Dias com pesagem necessários antes de mostrar a análise (~2 semanas) */
const DIAS_MINIMOS = 14;
/** Ordem de exibição: segunda a domingo */
const ORDEM = [1, 2, 3, 4, 5, 6, 0];

/** "na segunda", "no sábado" */
const noDia = (d: number) => `${d === 0 || d === 6 ? 'no' : 'na'} ${DIAS_SEMANA_LONGOS[d]}`;

export function DiasDaSemana({ serie }: { serie: PontoDiario[] }) {
  const tema = useTheme();

  if (serie.length < DIAS_MINIMOS) {
    const faltam = DIAS_MINIMOS - serie.length;
    return (
      <Cartao titulo="Dias da semana">
        <Vazio
          texto={`Depois de ${DIAS_MINIMOS} dias de pesagem dá para ver em que dia você costuma ganhar ou perder peso. Faltam ${faltam} ${faltam === 1 ? 'dia' : 'dias'}.`}
        />
      </Cartao>
    );
  }

  const variacoes = variacaoPorDiaSemana(serie);
  const comDado = variacoes.filter((v) => v.media !== null) as {
    diaSemana: number;
    media: number;
    amostras: number;
  }[];
  const maiorGanho = comDado.reduce<(typeof comDado)[number] | null>(
    (m, v) => (v.media > 0 && (!m || v.media > m.media) ? v : m),
    null
  );
  const maiorPerda = comDado.reduce<(typeof comDado)[number] | null>(
    (m, v) => (v.media < 0 && (!m || v.media < m.media) ? v : m),
    null
  );
  const maxAbs = Math.max(0.1, ...comDado.map((v) => Math.abs(v.media)));

  const frases: string[] = [];
  if (maiorGanho) {
    frases.push(
      `Costuma ganhar mais peso ${noDia(maiorGanho.diaSemana)} (${formatarVariacao(maiorGanho.media)}).`
    );
  }
  if (maiorPerda) {
    frases.push(
      `Costuma perder mais ${noDia(maiorPerda.diaSemana)} (${formatarVariacao(maiorPerda.media)}).`
    );
  }

  return (
    <Cartao titulo="Dias da semana">
      {frases.length > 0 ? <ThemedText type="small">{frases.join(' ')}</ThemedText> : null}
      <View style={{ gap: Spacing.two }}>
        {ORDEM.map((d) => {
          const v = variacoes[d];
          const fracao = v.media !== null ? Math.abs(v.media) / maxAbs : 0;
          const cor = v.media !== null && v.media > 0 ? tema.perigo : tema.sucesso;
          return (
            <View key={d} style={estilos.linha}>
              <ThemedText type="small" themeColor="textSecondary" style={estilos.dia}>
                {DIAS_SEMANA[d]}
              </ThemedText>
              <View style={estilos.barras}>
                <View style={estilos.metade}>
                  {v.media !== null && v.media < 0 ? (
                    <View
                      style={[estilos.barra, { width: `${fracao * 100}%`, backgroundColor: cor }]}
                    />
                  ) : null}
                </View>
                <View style={[estilos.eixo, { backgroundColor: tema.border }]} />
                <View style={[estilos.metade, estilos.direita]}>
                  {v.media !== null && v.media > 0 ? (
                    <View
                      style={[estilos.barra, { width: `${fracao * 100}%`, backgroundColor: cor }]}
                    />
                  ) : null}
                </View>
              </View>
              <ThemedText type="small" style={estilos.valor}>
                {v.media !== null ? formatarVariacao(v.media) : '—'}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Média da pesagem da manhã comparada com a do dia anterior.
      </ThemedText>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dia: { width: 34 },
  barras: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 14 },
  metade: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', height: '100%' },
  direita: { justifyContent: 'flex-start' },
  eixo: { width: 1, height: '100%' },
  barra: { height: '100%', borderRadius: 3 },
  valor: { width: 70, textAlign: 'right' },
});
