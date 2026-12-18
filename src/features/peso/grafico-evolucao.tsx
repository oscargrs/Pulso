import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Segmentos, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { chaveDia, formatarDiaCurto, somarDias } from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';

import { mediaMovel7, type PontoDiario } from './dados';
import { formatarKg } from './formato';

type Periodo = '30' | '90' | 'tudo';

const OPCOES: { valor: Periodo; rotulo: string }[] = [
  { valor: '30', rotulo: '30 dias' },
  { valor: '90', rotulo: '90 dias' },
  { valor: 'tudo', rotulo: 'Tudo' },
];

const ALTURA = 200;
const LARGURA_EIXO_Y = 36;
const SECOES = 4;
const MAX_ROTULOS_X = 5;

export function GraficoEvolucao({
  serie,
  metaKg,
}: {
  /** série diária completa (pesagem da manhã de cada dia) */
  serie: PontoDiario[];
  metaKg: number | null;
}) {
  const tema = useTheme();
  const [periodo, setPeriodo] = useState<Periodo>('30');
  const [largura, setLargura] = useState(0);

  const dados = useMemo(() => {
    // a média é calculada sobre a série inteira para não "começar do zero" no início do período
    const medias = mediaMovel7(serie);
    const corte =
      periodo === 'tudo' ? '' : chaveDia(somarDias(new Date(), -(Number(periodo) - 1)));
    const indices = serie.map((p, i) => i).filter((i) => serie[i].dia >= corte);
    const manha = indices.map((i) => serie[i]);
    const media = indices.map((i) => medias[i]);

    const valores = [...manha.map((p) => p.kg), ...media.map((p) => p.kg)];
    if (metaKg) valores.push(metaKg);
    const minimo = Math.min(...valores);
    const maximo = Math.max(...valores);
    const offset = Math.max(0, Math.floor(minimo) - 1);
    const passo = Math.max(1, Math.ceil((Math.ceil(maximo) + 1 - offset) / SECOES));
    const cadaQuantos = Math.max(1, Math.ceil(manha.length / MAX_ROTULOS_X));

    const rotulo = (i: number) =>
      i % cadaQuantos === 0 || i === manha.length - 1 ? formatarDiaCurto(manha[i].dia) : '';

    return {
      quantidade: manha.length,
      ultimaMedia: media[media.length - 1]?.kg ?? null,
      offset,
      passo,
      linhaManha: manha.map((p, i) => ({ value: p.kg, label: rotulo(i) })),
      linhaMedia: media.map((p) => ({ value: p.kg })),
    };
  }, [serie, periodo, metaKg]);

  const areaUtil = largura - LARGURA_EIXO_Y - Spacing.three * 2;
  const espacamento =
    dados.quantidade > 1 ? Math.max(2, areaUtil / (dados.quantidade - 1)) : areaUtil;
  const poucosPontos = dados.quantidade <= 31;
  const corMedia = tema.peso;
  const corManha = tema.textSecondary;

  return (
    <Cartao titulo="Evolução">
      <Segmentos opcoes={OPCOES} valor={periodo} onChange={setPeriodo} />
      <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {dados.quantidade < 2 ? (
          <Vazio texto="Pese-se em pelo menos 2 dias deste período para ver a evolução." />
        ) : largura > 0 ? (
          <LineChart
            data={dados.linhaManha}
            data2={dados.linhaMedia}
            height={ALTURA}
            width={areaUtil + Spacing.three * 2}
            spacing={espacamento}
            initialSpacing={Spacing.three}
            endSpacing={Spacing.three}
            disableScroll
            yAxisOffset={dados.offset}
            stepValue={dados.passo}
            noOfSections={SECOES}
            maxValue={dados.passo * SECOES}
            yAxisLabelWidth={LARGURA_EIXO_Y}
            formatYLabel={(l) => formatarInteiro(Number(l))}
            yAxisTextStyle={{ color: tema.textSecondary, fontSize: 11 }}
            xAxisLabelTextStyle={{ color: tema.textSecondary, fontSize: 10, width: 40 }}
            yAxisColor={tema.border}
            xAxisColor={tema.border}
            rulesColor={tema.border}
            color1={corManha}
            thickness1={1}
            dataPointsColor1={corManha}
            hideDataPoints1={!poucosPontos}
            dataPointsRadius={3}
            color2={corMedia}
            thickness2={3}
            hideDataPoints2
            curved
            showReferenceLine1={metaKg !== null && metaKg > 0}
            referenceLine1Position={metaKg ?? 0}
            referenceLine1Config={{
              color: tema.sucesso,
              thickness: 1,
              type: 'dashed',
              dashWidth: 6,
              dashGap: 4,
            }}
          />
        ) : null}
      </View>
      {dados.quantidade >= 2 ? (
        <View style={estilos.legenda}>
          <ItemLegenda cor={corManha} texto="Pesagem da manhã" />
          <ItemLegenda
            cor={corMedia}
            texto={
              dados.ultimaMedia !== null
                ? `Média de 7 dias (${formatarKg(dados.ultimaMedia)})`
                : 'Média de 7 dias'
            }
            grossa
          />
          {metaKg ? <ItemLegenda cor={tema.sucesso} texto={`Meta (${formatarKg(metaKg)})`} /> : null}
        </View>
      ) : null}
    </Cartao>
  );
}

function ItemLegenda({ cor, texto, grossa }: { cor: string; texto: string; grossa?: boolean }) {
  return (
    <View style={estilos.itemLegenda}>
      <View style={[estilos.traco, { backgroundColor: cor, height: grossa ? 3 : 1.5 }]} />
      <ThemedText type="small" themeColor="textSecondary">
        {texto}
      </ThemedText>
    </View>
  );
}

const estilos = StyleSheet.create({
  legenda: { gap: Spacing.one },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  traco: { width: 18, borderRadius: 2 },
});
