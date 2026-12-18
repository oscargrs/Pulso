import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Destaque, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  chaveDia,
  deIsoLocal,
  DIAS_SEMANA,
  formatarDiaComSemana,
  formatarDiaCurto,
} from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';

import { DICA_SINCRONIZAR, NotaPermissao } from './conectar-health-connect';
import type { BatimentosDia } from './health-connect';

const ALTURA = 180;
const LARGURA_EIXO_Y = 36;
const SECOES = 4;

const bpm = (n: number) => `${formatarInteiro(n)} bpm`;

function mediaDe(valores: number[]): number | null {
  return valores.length > 0
    ? Math.round(valores.reduce((s, v) => s + v, 0) / valores.length)
    : null;
}

/** `batimentos` cobre os últimos 30 dias; o gráfico usa só os `dias` finais. */
export function CartaoBatimentos({
  batimentos,
  dias,
  temRepouso,
  onLiberar,
}: {
  batimentos: BatimentosDia[];
  dias: number;
  temRepouso: boolean;
  onLiberar: () => void;
}) {
  const tema = useTheme();
  const [largura, setLargura] = useState(0);

  const comDado = batimentos.filter((b) => b.media !== null || b.repouso !== null);
  if (comDado.length === 0) {
    return (
      <Cartao titulo="Batimentos">
        <Vazio texto={DICA_SINCRONIZAR} />
        {!temRepouso ? <NotaPermissao tipo="RestingHeartRate" onLiberar={onLiberar} /> : null}
      </Cartao>
    );
  }

  const hoje = chaveDia();
  // o dia mais recente com alguma leitura (normalmente hoje)
  const recente = comDado[comDado.length - 1];
  const rotuloDia = recente.dia === hoje ? 'Hoje' : formatarDiaComSemana(recente.dia);

  const doPeriodo = batimentos.slice(-dias);
  const medias = doPeriodo.flatMap((b) => (b.media !== null ? [b.media] : []));
  const repousos = doPeriodo.flatMap((b) => (b.repouso !== null ? [b.repouso] : []));
  const mediaPeriodo = mediaDe(medias);
  const repousoPeriodo = mediaDe(repousos);

  // eixo Y com folga de 5 bpm e faixas múltiplas de 5
  const valores = [...medias, ...repousos];
  const temGrafico = valores.length > 0;
  const minimo = temGrafico ? Math.min(...valores) : 0;
  const maximo = temGrafico ? Math.max(...valores) : 0;
  const offset = Math.max(0, Math.floor((minimo - 5) / 10) * 10);
  const passo = Math.max(5, Math.ceil((maximo + 5 - offset) / SECOES / 5) * 5);

  const n = doPeriodo.length;
  const rotulo = (dia: string, i: number) => {
    if (n <= 7) return DIAS_SEMANA[deIsoLocal(dia).getDay()];
    return (n - 1 - i) % 7 === 0 ? formatarDiaCurto(dia) : '';
  };
  const linhaMedia = doPeriodo.map((b, i) => ({
    value: b.media ?? undefined,
    label: rotulo(b.dia, i),
  }));
  const linhaRepouso = doPeriodo.map((b) => ({
    value: b.repouso ?? undefined,
  }));

  const areaUtil = largura - LARGURA_EIXO_Y - Spacing.three * 2;
  const espacamento = n > 1 ? Math.max(2, areaUtil / (n - 1)) : areaUtil;
  const corMedia = tema.proteina;
  const corRepouso = tema.textSecondary;

  return (
    <Cartao titulo="Batimentos">
      <ThemedText type="small" themeColor="textSecondary">
        {rotuloDia}
      </ThemedText>
      <View style={estilos.linha}>
        <View style={estilos.coluna}>
          <Destaque
            valor={recente.media !== null ? formatarInteiro(recente.media) : '—'}
            rotulo={
              recente.minimo !== null && recente.maximo !== null
                ? `bpm de média (${formatarInteiro(recente.minimo)} a ${formatarInteiro(recente.maximo)})`
                : 'bpm de média'
            }
            cor="proteina"
          />
        </View>
        {recente.repouso !== null ? (
          <View style={estilos.coluna}>
            <Destaque valor={formatarInteiro(recente.repouso)} rotulo="bpm em repouso" />
          </View>
        ) : null}
      </View>
      {!temRepouso ? <NotaPermissao tipo="RestingHeartRate" onLiberar={onLiberar} /> : null}

      <View style={estilos.bloco}>
        <ThemedText type="smallBold">Últimos {dias} dias</ThemedText>
        {!temGrafico ? (
          <Vazio texto="Nenhuma leitura neste período." />
        ) : (
          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
            {largura > 0 ? (
              <LineChart
                key={`${n}-${largura}`}
                data={linhaMedia}
                data2={repousos.length > 0 ? linhaRepouso : undefined}
                height={ALTURA}
                width={areaUtil + Spacing.three * 2}
                spacing={espacamento}
                initialSpacing={Spacing.three}
                endSpacing={Spacing.three}
                disableScroll
                extrapolateMissingValues={false}
                yAxisOffset={offset}
                stepValue={passo}
                noOfSections={SECOES}
                maxValue={passo * SECOES}
                yAxisLabelWidth={LARGURA_EIXO_Y}
                formatYLabel={(l) => formatarInteiro(Number(l))}
                yAxisTextStyle={{ color: tema.textSecondary, fontSize: 11 }}
                xAxisLabelTextStyle={{
                  color: tema.textSecondary,
                  fontSize: 11,
                  width: 40,
                }}
                yAxisColor={tema.border}
                xAxisColor={tema.border}
                rulesColor={tema.border}
                color1={corMedia}
                thickness1={2.5}
                dataPointsColor1={corMedia}
                hideDataPoints1={n > 7}
                color2={corRepouso}
                thickness2={1.5}
                dataPointsColor2={corRepouso}
                hideDataPoints2={n > 7}
                dataPointsRadius={3}
                isAnimated={false}
              />
            ) : null}
          </View>
        )}
        {temGrafico ? (
          <View style={estilos.legenda}>
            <ItemLegenda cor={corMedia} texto="Média do dia" grossa />
            {repousos.length > 0 ? <ItemLegenda cor={corRepouso} texto="Em repouso" /> : null}
          </View>
        ) : null}
      </View>

      <View style={estilos.linha}>
        <View style={estilos.coluna}>
          <Destaque
            valor={mediaPeriodo !== null ? bpm(mediaPeriodo) : '—'}
            rotulo="média no período"
            cor="proteina"
          />
        </View>
        {repousoPeriodo !== null ? (
          <View style={estilos.coluna}>
            <Destaque valor={bpm(repousoPeriodo)} rotulo="repouso, em média" />
          </View>
        ) : null}
      </View>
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
  bloco: { gap: Spacing.two },
  linha: { flexDirection: 'row', gap: Spacing.three },
  coluna: { flex: 1 },
  legenda: { gap: Spacing.one },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  traco: { width: 18, borderRadius: 2 },
});
