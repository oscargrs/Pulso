import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deIsoLocal, DIAS_SEMANA, formatarDiaCurto } from '@/lib/datas';

const LARGURA_EIXO_Y = 44;

export type PontoBarra = { dia: string; valor: number };

/**
 * Barras por dia no mesmo estilo dos históricos de Água e Comida: rótulo do dia da semana
 * na semana, uma data a cada 7 dias no mês, e meta opcional como linha tracejada.
 */
export function GraficoBarras({
  pontos,
  cor,
  topo,
  rotuloEixo,
  meta,
  cheia,
}: {
  pontos: PontoBarra[];
  /** cor da barra (hex do tema) */
  cor: string;
  topo: number;
  rotuloEixo: (valor: number) => string;
  meta?: number;
  /** barras que aparecem com a cor cheia; as outras ficam claras. Sem isso, todas cheias. */
  cheia?: (valor: number) => boolean;
}) {
  const tema = useTheme();
  const [largura, setLargura] = useState(0);

  const n = pontos.length;
  const areaUtil = Math.max(0, largura - LARGURA_EIXO_Y - Spacing.two);
  const fatia = n > 0 ? areaUtil / n : 0;
  const barWidth = Math.max(4, fatia * (n <= 7 ? 0.6 : 0.65));
  const spacing = Math.max(1, fatia - barWidth);

  const dados = pontos.map((p, i) => {
    let rotulo = '';
    if (n <= 7) rotulo = DIAS_SEMANA[deIsoLocal(p.dia).getDay()];
    else if ((n - 1 - i) % 7 === 0) rotulo = formatarDiaCurto(p.dia);
    return {
      value: p.valor,
      label: rotulo,
      frontColor: !cheia || cheia(p.valor) ? cor : `${cor}66`,
      labelWidth: n <= 7 ? fatia : 40,
      labelTextStyle: { color: tema.textSecondary, fontSize: 11 },
    };
  });

  const temMeta = meta !== undefined && meta > 0;

  return (
    <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={estilos.grafico}>
      {largura > 0 ? (
        <BarChart
          key={`${n}-${largura}`}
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
          formatYLabel={(v) => rotuloEixo(Number(v))}
          yAxisTextStyle={{ color: tema.textSecondary, fontSize: 11 }}
          yAxisColor={tema.border}
          xAxisColor={tema.border}
          rulesColor={tema.border}
          rulesType="solid"
          disableScroll
          disablePress
          isAnimated={false}
          showReferenceLine1={temMeta}
          referenceLine1Position={meta ?? 0}
          referenceLine1Config={{
            color: tema.textSecondary,
            type: 'dashed',
            thickness: 1.5,
            dashWidth: 4,
            dashGap: 4,
          }}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grafico: { overflow: 'hidden' },
});
