import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Destaque, Segmentos, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { chaveDia, formatarDiaCurto, DIAS_SEMANA, deIsoLocal } from '@/lib/datas';
import { formatarDecimal, formatarInteiro, formatarMl } from '@/lib/numeros';

import type { TotalDia } from './dados';

export type Periodo = 'semana' | 'mes';

const LARGURA_EIXO_Y = 40;

/** Arredonda o topo do gráfico para um valor redondo acima da meta e do maior dia */
function topoDoGrafico(maior: number, meta: number): number {
  // 4 faixas, cada uma múltipla de 250 ml, para os rótulos do eixo ficarem redondos
  const alvo = Math.max(maior, meta, 1000) * 1.1;
  const faixa = Math.ceil(alvo / 4 / 250) * 250;
  return faixa * 4;
}

function rotuloEixo(valor: string): string {
  const n = Number(valor);
  if (!Number.isFinite(n) || n === 0) return '0';
  if (n < 1000) return formatarInteiro(n);
  const litros = n / 1000;
  return `${Number.isInteger(litros) ? litros : formatarDecimal(litros)} L`;
}

export function HistoricoAgua({
  periodo,
  onPeriodo,
  totais,
  meta,
}: {
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  totais: TotalDia[];
  meta: number;
}) {
  const tema = useTheme();
  const [largura, setLargura] = useState(0);

  const hoje = chaveDia();
  const comRegistro = totais.filter((t) => t.ml > 0);
  // a média ignora hoje (dia em andamento) e dias sem nenhum registro
  const paraMedia = comRegistro.filter((t) => t.dia !== hoje);
  const media =
    paraMedia.length > 0 ? Math.round(paraMedia.reduce((s, t) => s + t.ml, 0) / paraMedia.length) : 0;
  const diasNaMeta = totais.filter((t) => meta > 0 && t.ml >= meta).length;

  const n = totais.length;
  const areaUtil = Math.max(0, largura - LARGURA_EIXO_Y - Spacing.two);
  const fatia = n > 0 ? areaUtil / n : 0;
  const barWidth = Math.max(4, fatia * (n <= 7 ? 0.6 : 0.65));
  const spacing = Math.max(1, fatia - barWidth);

  const dados = totais.map((t, i) => {
    let rotulo = '';
    if (n <= 7) rotulo = DIAS_SEMANA[deIsoLocal(t.dia).getDay()];
    else if ((n - 1 - i) % 7 === 0) rotulo = formatarDiaCurto(t.dia);
    return {
      value: t.ml,
      label: rotulo,
      frontColor: meta > 0 && t.ml >= meta ? tema.agua : `${tema.agua}66`,
      labelWidth: n <= 7 ? fatia : 40,
      labelTextStyle: { color: tema.textSecondary, fontSize: 11 },
    };
  });

  const maior = totais.reduce((m, t) => Math.max(m, t.ml), 0);
  const topo = topoDoGrafico(maior, meta);

  return (
    <Cartao titulo="Histórico">
      <Segmentos<Periodo>
        opcoes={[
          { valor: 'semana', rotulo: 'Semana' },
          { valor: 'mes', rotulo: 'Mês' },
        ]}
        valor={periodo}
        onChange={onPeriodo}
      />

      {comRegistro.length === 0 ? (
        <Vazio texto="Nenhum registro neste período." />
      ) : (
        <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={estilos.grafico}>
          {largura > 0 ? (
            <BarChart
              key={`${periodo}-${largura}`}
              data={dados}
              width={areaUtil}
              height={180}
              barWidth={barWidth}
              spacing={spacing}
              initialSpacing={spacing / 2}
              endSpacing={0}
              barBorderTopLeftRadius={3}
              barBorderTopRightRadius={3}
              maxValue={topo}
              noOfSections={4}
              yAxisLabelWidth={LARGURA_EIXO_Y}
              formatYLabel={rotuloEixo}
              yAxisTextStyle={{ color: tema.textSecondary, fontSize: 11 }}
              yAxisColor={tema.border}
              xAxisColor={tema.border}
              rulesColor={tema.border}
              rulesType="solid"
              disableScroll
              disablePress
              isAnimated={false}
              showReferenceLine1={meta > 0}
              referenceLine1Position={meta}
              referenceLine1Config={{
                color: tema.text,
                thickness: 1,
                dashWidth: 4,
                dashGap: 4,
              }}
            />
          ) : null}
          {meta > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Linha tracejada: meta de {formatarMl(meta)}. Barras cheias: dias em que bateu a meta.
            </ThemedText>
          ) : null}
        </View>
      )}

      <View style={estilos.linha}>
        <View style={estilos.coluna}>
          <Destaque valor={media > 0 ? formatarMl(media) : '—'} rotulo="média por dia" cor="agua" />
        </View>
        <View style={estilos.coluna}>
          <Destaque valor={`${diasNaMeta} de ${n}`} rotulo="dias na meta" />
        </View>
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grafico: { gap: Spacing.two, overflow: 'hidden' },
  linha: { flexDirection: 'row', gap: Spacing.three },
  coluna: { flex: 1 },
});
