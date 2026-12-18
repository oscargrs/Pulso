import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Cartao, Destaque, Segmentos, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  chaveDia,
  deIsoLocal,
  DIAS_SEMANA,
  DIAS_SEMANA_LONGOS,
  formatarDiaCurto,
} from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';

import {
  kcalPorTipo,
  metaKcal,
  rotuloTipo,
  TIPOS_REFEICAO,
  totaisUltimosDias,
  type TipoRefeicao,
  type TotalDiaAlimentacao,
} from './dados';

type Periodo = 'semana' | 'mes';

const DIAS_PERIODO: Record<Periodo, number> = { semana: 7, mes: 30 };
/** 8 semanas para a análise por dia da semana */
const DIAS_ANALISE = 56;
const LARGURA_EIXO_Y = 44;
/** margem para considerar o dia "dentro da meta" */
const TOLERANCIA_META = 0.1;
// segunda primeiro, como no calendário brasileiro
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];

type Dados = {
  totais: TotalDiaAlimentacao[]; // últimos 56 dias, do mais antigo até hoje
  porTipo: { tipo: TipoRefeicao; kcal: number; dias: number }[];
  meta: number;
  metaEstimada: boolean;
};

const kcalTexto = (n: number) => `${formatarInteiro(n)} kcal`;

/** "na segunda", "no sábado" */
function comArtigo(dia: number): string {
  return `${dia === 0 || dia === 6 ? 'no' : 'na'} ${DIAS_SEMANA_LONGOS[dia]}`;
}

/** Topo redondo do gráfico, acima da meta e do maior dia */
function topoDoGrafico(maior: number, meta: number): number {
  const alvo = Math.max(maior, meta, 1000) * 1.1;
  const faixa = Math.ceil(alvo / 4 / 250) * 250;
  return faixa * 4;
}

function rotuloEixo(valor: string): string {
  const n = Number(valor);
  if (!Number.isFinite(n) || n === 0) return '0';
  return formatarInteiro(n);
}

export function HistoricoAlimentacao({ atualizacao }: { atualizacao: number }) {
  const db = useSQLiteContext();
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [dados, setDados] = useState<Dados | null>(null);

  // Recarrega ao ganhar foco e quando `atualizacao` ou o período mudam com a tela aberta.
  const efeito = useCallback(() => {
    // `atualizacao` muda a cada salvar/apagar. Precisa ser uma leitura real: o React Compiler
    // descarta `void atualizacao`, e aí o efeito não roda de novo (visto no aparelho).
    if (atualizacao < 0) return;
    let ativo = true;
    async function carregar() {
      const totais = await totaisUltimosDias(db, DIAS_ANALISE);
      const n = DIAS_PERIODO[periodo];
      const inicio = totais[totais.length - n].dia;
      const fim = totais[totais.length - 1].dia;
      const [porTipo, meta] = await Promise.all([kcalPorTipo(db, inicio, fim), metaKcal(db)]);
      if (!ativo) return;
      setDados({
        totais,
        porTipo,
        meta: meta?.kcal ?? 0,
        metaEstimada: meta?.estimada ?? false,
      });
    }
    void carregar();
    return () => {
      ativo = false;
    };
  }, [db, periodo, atualizacao]);
  useFocusEffect(efeito);
  useEffect(efeito, [efeito]);

  if (!dados) return null;

  const hoje = chaveDia();
  const doPeriodo = dados.totais.slice(-DIAS_PERIODO[periodo]);
  const comRegistro = doPeriodo.filter((t) => t.kcal > 0);

  return (
    <View style={estilos.pilha}>
      <CartaoGrafico
        periodo={periodo}
        onPeriodo={setPeriodo}
        totais={doPeriodo}
        meta={dados.meta}
        metaEstimada={dados.metaEstimada}
        hoje={hoje}
      />
      {comRegistro.length > 0 ? (
        <>
          <CartaoMacros totais={doPeriodo} hoje={hoje} />
          <CartaoRefeicoes porTipo={dados.porTipo} />
        </>
      ) : null}
      <CartaoDiasSemana totais={dados.totais} hoje={hoje} />
    </View>
  );
}

// ---------- 1. Histórico ----------

function CartaoGrafico({
  periodo,
  onPeriodo,
  totais,
  meta,
  metaEstimada,
  hoje,
}: {
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  totais: TotalDiaAlimentacao[];
  meta: number;
  metaEstimada: boolean;
  hoje: string;
}) {
  const tema = useTheme();
  const [largura, setLargura] = useState(0);

  const comRegistro = totais.filter((t) => t.kcal > 0);
  // hoje está em andamento: fica fora da média e da contagem da meta
  const completos = comRegistro.filter((t) => t.dia !== hoje);
  const media =
    completos.length > 0
      ? Math.round(completos.reduce((s, t) => s + t.kcal, 0) / completos.length)
      : 0;
  const naMeta = (kcal: number) => meta > 0 && Math.abs(kcal - meta) <= meta * TOLERANCIA_META;
  const diasNaMeta = completos.filter((t) => naMeta(t.kcal)).length;

  const n = totais.length;
  const areaUtil = Math.max(0, largura - LARGURA_EIXO_Y - Spacing.two);
  const fatia = n > 0 ? areaUtil / n : 0;
  const barWidth = Math.max(4, fatia * (n <= 7 ? 0.6 : 0.65));
  const spacing = Math.max(1, fatia - barWidth);

  const barras = totais.map((t, i) => {
    let rotulo = '';
    if (n <= 7) rotulo = DIAS_SEMANA[deIsoLocal(t.dia).getDay()];
    else if ((n - 1 - i) % 7 === 0) rotulo = formatarDiaCurto(t.dia);
    return {
      value: Math.round(t.kcal),
      label: rotulo,
      frontColor: meta === 0 || naMeta(t.kcal) ? tema.comida : `${tema.comida}66`,
      labelWidth: n <= 7 ? fatia : 40,
      labelTextStyle: { color: tema.textSecondary, fontSize: 11 },
    };
  });

  const maior = totais.reduce((m, t) => Math.max(m, t.kcal), 0);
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
        <Vazio texto="Nenhuma refeição registrada neste período." />
      ) : (
        <>
          <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={estilos.grafico}>
            {largura > 0 ? (
              <BarChart
                key={`${periodo}-${largura}`}
                data={barras}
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
                  color: tema.textSecondary,
                  type: 'dashed',
                  thickness: 1.5,
                  dashWidth: 4,
                  dashGap: 4,
                }}
              />
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              {meta > 0
                ? `Linha tracejada: meta de ${kcalTexto(meta)}${metaEstimada ? ' (estimada)' : ''}. Barras cheias: dias dentro da meta (±10%).`
                : 'Defina uma meta de calorias em Ajustes para comparar os dias.'}
            </ThemedText>
          </View>

          <View style={estilos.linha}>
            <View style={estilos.coluna}>
              <Destaque
                valor={media > 0 ? formatarInteiro(media) : '—'}
                rotulo="kcal por dia, em média"
                cor="comida"
              />
            </View>
            {meta > 0 ? (
              <View style={estilos.coluna}>
                <Destaque
                  valor={completos.length > 0 ? `${diasNaMeta} de ${completos.length}` : '—'}
                  rotulo="dias dentro da meta"
                />
              </View>
            ) : null}
          </View>
          {completos.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Só há registros de hoje. A média aparece a partir de amanhã, sem contar o dia em
              andamento.
            </ThemedText>
          ) : null}
        </>
      )}
    </Cartao>
  );
}

// ---------- 2. Macros ----------

function CartaoMacros({ totais, hoje }: { totais: TotalDiaAlimentacao[]; hoje: string }) {
  const tema = useTheme();
  const comRegistro = totais.filter((t) => t.kcal > 0);
  const completos = comRegistro.filter((t) => t.dia !== hoje);
  // média em gramas pelos dias completos; se só houver hoje, usa hoje mesmo
  const base = completos.length > 0 ? completos : comRegistro;
  const media = (campo: 'proteina_g' | 'carbo_g' | 'gordura_g') =>
    base.reduce((s, t) => s + t[campo], 0) / base.length;

  // distribuição pelas calorias de cada macro no período inteiro
  const kcalP = comRegistro.reduce((s, t) => s + t.proteina_g, 0) * 4;
  const kcalC = comRegistro.reduce((s, t) => s + t.carbo_g, 0) * 4;
  const kcalG = comRegistro.reduce((s, t) => s + t.gordura_g, 0) * 9;
  const soma = kcalP + kcalC + kcalG;

  const macros = [
    {
      nome: 'Proteína',
      gramas: media('proteina_g'),
      kcal: kcalP,
      cor: tema.proteina,
    },
    {
      nome: 'Carboidrato',
      gramas: media('carbo_g'),
      kcal: kcalC,
      cor: tema.carbo,
    },
    {
      nome: 'Gordura',
      gramas: media('gordura_g'),
      kcal: kcalG,
      cor: tema.gordura,
    },
  ];

  return (
    <Cartao titulo="Macros no período">
      {soma > 0 ? (
        <View
          style={[estilos.empilhada, { backgroundColor: tema.backgroundSelected }]}
          accessibilityLabel={macros
            .map((m) => `${m.nome} ${Math.round((m.kcal / soma) * 100)}%`)
            .join(', ')}
        >
          {macros.map((m) =>
            m.kcal > 0 ? (
              <View key={m.nome} style={{ flex: m.kcal, backgroundColor: m.cor }} />
            ) : null,
          )}
        </View>
      ) : null}
      <View style={estilos.lista}>
        {macros.map((m) => (
          <View key={m.nome} style={estilos.linhaLegenda}>
            <View style={[estilos.bolinha, { backgroundColor: m.cor }]} />
            <ThemedText type="small" style={estilos.flex}>
              {m.nome}
            </ThemedText>
            <ThemedText type="smallBold">{formatarInteiro(m.gramas)} g/dia</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={estilos.percentual}>
              {soma > 0 ? `${formatarInteiro((m.kcal / soma) * 100)}%` : '—'}
            </ThemedText>
          </View>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Gramas: média por dia com registro
        {completos.length > 0 ? ', sem contar hoje' : ''}. %: parte das calorias (proteína e
        carboidrato 4 kcal/g, gordura 9 kcal/g).
      </ThemedText>
    </Cartao>
  );
}

// ---------- 3. Por refeição ----------

function CartaoRefeicoes({
  porTipo,
}: {
  porTipo: { tipo: TipoRefeicao; kcal: number; dias: number }[];
}) {
  const linhas = TIPOS_REFEICAO.map((t) => {
    const r = porTipo.find((x) => x.tipo === t.valor);
    return {
      tipo: t.valor,
      media: r && r.dias > 0 ? r.kcal / r.dias : 0,
      dias: r?.dias ?? 0,
    };
  }).filter((l) => l.dias > 0);

  if (linhas.length === 0) return null;

  const maior = linhas.reduce((a, b) => (b.media > a.media ? b : a));
  const topo = Math.max(1, maior.media);

  return (
    <Cartao titulo="Por refeição">
      {linhas.length >= 2 ? (
        <ThemedText type="small">
          Maior média: {rotuloTipo(maior.tipo).toLowerCase()}, com{' '}
          {kcalTexto(Math.round(maior.media))}.
        </ThemedText>
      ) : null}
      <View style={estilos.lista}>
        {linhas.map((l) => {
          const destaque = linhas.length >= 2 && l.tipo === maior.tipo;
          return (
            <View key={l.tipo} style={estilos.blocoRefeicao}>
              <View style={estilos.linhaLegenda}>
                <ThemedText
                  type={destaque ? 'smallBold' : 'small'}
                  themeColor={destaque ? 'text' : 'textSecondary'}
                  style={estilos.flex}
                >
                  {rotuloTipo(l.tipo)}
                </ThemedText>
                <ThemedText type={destaque ? 'smallBold' : 'small'}>
                  {kcalTexto(Math.round(l.media))}
                </ThemedText>
              </View>
              <BarraProgresso fracao={l.media / topo} cor="comida" />
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Média dos dias em que a refeição foi registrada.
      </ThemedText>
    </Cartao>
  );
}

// ---------- 4. Dias da semana ----------

function CartaoDiasSemana({ totais, hoje }: { totais: TotalDiaAlimentacao[]; hoje: string }) {
  const grupos = new Map<number, { soma: number; dias: number }>();
  for (const t of totais) {
    if (t.kcal <= 0 || t.dia === hoje) continue;
    const d = deIsoLocal(t.dia).getDay();
    const g = grupos.get(d) ?? { soma: 0, dias: 0 };
    grupos.set(d, { soma: g.soma + t.kcal, dias: g.dias + 1 });
  }
  const medias = [...grupos.entries()].map(([dia, g]) => ({
    dia,
    media: g.soma / g.dias,
  }));

  if (medias.length < 2) {
    return (
      <Cartao titulo="Dias da semana">
        <Vazio texto="Registre refeições em pelo menos dois dias da semana diferentes para comparar." />
      </Cartao>
    );
  }

  const maior = medias.reduce((a, b) => (b.media > a.media ? b : a));
  const menor = medias.reduce((a, b) => (b.media < a.media ? b : a));
  const topo = Math.max(1, maior.media);
  const temComparacao = maior.media !== menor.media;

  return (
    <Cartao titulo="Dias da semana">
      {temComparacao ? (
        <ThemedText type="small">
          Você come mais {comArtigo(maior.dia)} ({kcalTexto(Math.round(maior.media))}) e menos{' '}
          {comArtigo(menor.dia)} ({kcalTexto(Math.round(menor.media))}).
        </ThemedText>
      ) : null}
      <View style={estilos.lista}>
        {ORDEM_SEMANA.map((i) => {
          const m = medias.find((x) => x.dia === i);
          const destaque = temComparacao && (i === maior.dia || i === menor.dia);
          return (
            <View key={i} style={estilos.linhaLegenda}>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={destaque ? 'text' : 'textSecondary'}
                style={estilos.dia}
              >
                {DIAS_SEMANA[i]}
              </ThemedText>
              <View style={estilos.flex}>
                <BarraProgresso fracao={m ? m.media / topo : 0} cor="comida" />
              </View>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={m ? 'text' : 'textSecondary'}
                style={estilos.valor}
              >
                {m ? formatarInteiro(m.media) : '—'}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        kcal médias das últimas 8 semanas, só dos dias com registro e sem contar hoje.
      </ThemedText>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  pilha: { gap: Spacing.three },
  grafico: { gap: Spacing.two, overflow: 'hidden' },
  linha: { flexDirection: 'row', gap: Spacing.three },
  coluna: { flex: 1 },
  flex: { flex: 1 },
  lista: { gap: Spacing.two },
  empilhada: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
  },
  linhaLegenda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  bolinha: { width: 10, height: 10, borderRadius: 5 },
  percentual: { width: 44, textAlign: 'right' },
  blocoRefeicao: { gap: Spacing.one },
  dia: { width: 36 },
  valor: { width: 56, textAlign: 'right' },
});
