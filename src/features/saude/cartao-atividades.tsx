import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Destaque, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { chaveDia, DIAS_SEMANA_LONGOS, formatarDiaCurto, ultimosDias } from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';

import {
  formatarDistancia,
  NOME_CATEGORIA,
  type Atividade,
  type Categoria,
} from './atividades';
import { GraficoBarras } from './grafico-barras';
import { formatarDuracao } from './health-connect';

const ORDEM: Categoria[] = ['caminhada', 'bike', 'corrida', 'outro'];
const LISTA_INICIAL = 5;

/** "na segunda", "no sábado" */
function comArtigo(dia: number): string {
  return `${dia === 0 || dia === 6 ? 'no' : 'na'} ${DIAS_SEMANA_LONGOS[dia]}`;
}

/** "segunda, quarta e sexta" */
function juntar(itens: string[]): string {
  return itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

function hora(d: Date) {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** Topo redondo em múltiplos de 4 × 15 min */
function topoMinutos(maior: number) {
  return Math.max(60, Math.ceil((maior * 1.1) / 60) * 60);
}

/**
 * Caminhadas, pedaladas e outros exercícios do período. `atividades` são as dos últimos
 * 56 dias (8 semanas), usadas inteiras na análise por dia da semana.
 */
export function CartaoAtividades({
  atividades,
  dias,
}: {
  atividades: Atividade[];
  dias: number;
}) {
  const tema = useTheme();
  const [verTodas, setVerTodas] = useState(false);

  const diasPeriodo = ultimosDias(dias);
  const primeiroDia = diasPeriodo[0];
  const doPeriodo = atividades.filter((a) => chaveDia(a.inicio) >= primeiroDia);

  if (atividades.length === 0) {
    return (
      <Cartao titulo="Atividades">
        <Vazio texto="Nenhuma caminhada ou pedalada ainda. No app do Strava, ligue o Health Connect em Configurações → Aplicativos e dispositivos; a pulseira também manda os exercícios que registra." />
      </Cartao>
    );
  }

  // Totais por tipo no período
  const totais = ORDEM.map((c) => {
    const lista = doPeriodo.filter((a) => a.categoria === c);
    return {
      categoria: c,
      vezes: lista.length,
      metros: lista.reduce((s, a) => s + a.metros, 0),
      minutos: lista.reduce((s, a) => s + a.minutos, 0),
    };
  }).filter((t) => t.vezes > 0);

  const minutosTotal = doPeriodo.reduce((s, a) => s + a.minutos, 0);
  const kmTotal = doPeriodo.reduce((s, a) => s + a.metros, 0);

  // Minutos por dia, para o gráfico
  const porDia = new Map<string, number>();
  for (const a of doPeriodo) {
    const d = chaveDia(a.inicio);
    porDia.set(d, (porDia.get(d) ?? 0) + a.minutos);
  }
  const pontos = diasPeriodo.map((dia) => ({ dia, valor: Math.round(porDia.get(dia) ?? 0) }));
  const maior = Math.max(...pontos.map((p) => p.valor));

  // Dia da semana com mais e menos exercício nas 8 semanas (minutos somados)
  const porSemana = new Map<number, number>();
  for (const a of atividades) {
    const d = a.inicio.getDay();
    porSemana.set(d, (porSemana.get(d) ?? 0) + a.minutos);
  }
  // segunda primeiro; dia sem exercício conta como zero
  const semana = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ dia: d, minutos: porSemana.get(d) ?? 0 }));
  const mais = semana.reduce((a, b) => (b.minutos > a.minutos ? b : a));
  const menos = semana.reduce((a, b) => (b.minutos < a.minutos ? b : a));
  const semExercicio = semana.filter((d) => d.minutos === 0).map((d) => comArtigo(d.dia));
  const comparaDias = porSemana.size >= 2;
  const fraseMenos =
    semExercicio.length === 0
      ? `e menos ${comArtigo(menos.dia)}`
      : `e nunca ${juntar(semExercicio)}`;

  const lista = verTodas ? doPeriodo : doPeriodo.slice(0, LISTA_INICIAL);

  return (
    <Cartao titulo="Atividades">
      {doPeriodo.length === 0 ? (
        <Vazio texto="Nenhuma atividade neste período." />
      ) : (
        <>
          <View style={estilos.linha}>
            <Destaque
              valor={formatarDuracao(minutosTotal)}
              rotulo={`em ${doPeriodo.length} ${doPeriodo.length === 1 ? 'atividade' : 'atividades'}`}
              cor="sucesso"
            />
            {kmTotal > 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={estilos.direita}>
                {formatarDistancia(kmTotal)}
                {'\n'}no total
              </ThemedText>
            ) : null}
          </View>

          <View style={estilos.tabela}>
            {totais.map((t) => (
              <View key={t.categoria} style={estilos.linhaTabela}>
                <ThemedText type="small" style={estilos.flex}>
                  {NOME_CATEGORIA[t.categoria]} · {t.vezes}×
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.metros > 0 ? `${formatarDistancia(t.metros)} · ` : ''}
                  {formatarDuracao(t.minutos)}
                </ThemedText>
              </View>
            ))}
          </View>

          <ThemedText type="smallBold">Minutos de exercício por dia</ThemedText>
          <GraficoBarras
            pontos={pontos}
            cor={tema.sucesso}
            topo={topoMinutos(maior)}
            rotuloEixo={(v) => (v === 0 ? '0' : `${formatarInteiro(v)} min`)}
          />
        </>
      )}

      {comparaDias ? (
        <ThemedText type="small">
          Nas últimas 8 semanas, você se exercitou mais {comArtigo(mais.dia)} {fraseMenos}.
        </ThemedText>
      ) : null}

      {doPeriodo.length > 0 ? (
        <View style={estilos.tabela}>
          <ThemedText type="smallBold">Recentes</ThemedText>
          {lista.map((a) => (
            <View key={a.id} style={estilos.item}>
              <View style={estilos.flex}>
                <ThemedText type="small">
                  {a.titulo ?? NOME_CATEGORIA[a.categoria]}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatarDiaCurto(chaveDia(a.inicio))} às {hora(a.inicio)} · {a.origem}
                </ThemedText>
              </View>
              <View style={estilos.valores}>
                <ThemedText type="small">
                  {a.metros > 0 ? formatarDistancia(a.metros) : formatarDuracao(a.minutos)}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {a.metros > 0 ? formatarDuracao(a.minutos) : ''}
                  {a.kcal ? `${a.metros > 0 ? ' · ' : ''}${formatarInteiro(a.kcal)} kcal` : ''}
                </ThemedText>
              </View>
            </View>
          ))}
          {doPeriodo.length > LISTA_INICIAL ? (
            <Botao
              rotulo={verTodas ? 'Mostrar menos' : `Ver todas (${doPeriodo.length})`}
              variante="texto"
              compacto
              onPress={() => setVerTodas((v) => !v)}
            />
          ) : null}
        </View>
      ) : null}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  direita: { textAlign: 'right' },
  tabela: { gap: Spacing.two },
  linhaTabela: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  item: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  valores: { alignItems: 'flex-end' },
  flex: { flex: 1 },
});
