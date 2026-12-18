import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Cartao, Destaque, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { chaveDia, deIsoLocal, DIAS_SEMANA, DIAS_SEMANA_LONGOS } from '@/lib/datas';
import { formatarDecimal, formatarInteiro } from '@/lib/numeros';

import { DICA_SINCRONIZAR, NotaPermissao } from './conectar-health-connect';
import { GraficoBarras } from './grafico-barras';
import type { PassosDia } from './health-connect';

// segunda primeiro, como no calendário brasileiro
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];

/** "na segunda", "no sábado" */
function comArtigo(dia: number): string {
  return `${dia === 0 || dia === 6 ? 'no' : 'na'} ${DIAS_SEMANA_LONGOS[dia]}`;
}

/** Topo redondo do gráfico: 4 faixas múltiplas de 1.000 passos, acima da meta e do maior dia */
function topoPassos(maior: number, meta: number): number {
  const alvo = Math.max(maior, meta, 1000) * 1.1;
  return Math.ceil(alvo / 4 / 1000) * 1000 * 4;
}

function rotuloEixo(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '0';
  return `${formatarInteiro(n / 1000)} mil`;
}

const passosTexto = (n: number) => `${formatarInteiro(n)} passos`;

/**
 * Hoje, o gráfico do período e a média. `passos` são os últimos 56 dias (mais antigo
 * primeiro); o gráfico usa só os `dias` finais.
 */
export function CartaoPassos({
  passos,
  dias,
  meta,
  temDistancia,
  onLiberar,
}: {
  passos: PassosDia[];
  dias: number;
  meta: number;
  temDistancia: boolean;
  onLiberar: () => void;
}) {
  const tema = useTheme();
  const hoje = chaveDia();

  if (!passos.some((p) => p.passos > 0)) {
    return (
      <Cartao titulo="Passos">
        <Vazio texto={DICA_SINCRONIZAR} />
      </Cartao>
    );
  }

  const deHoje = passos[passos.length - 1];
  const falta = Math.max(0, meta - deHoje.passos);

  const doPeriodo = passos.slice(-dias);
  // hoje está em andamento: fica fora da média, assim como os dias sem passo nenhum
  const completos = doPeriodo.filter((p) => p.dia !== hoje && p.passos > 0);
  const media =
    completos.length > 0
      ? Math.round(completos.reduce((s, p) => s + p.passos, 0) / completos.length)
      : 0;
  const diasNaMeta = doPeriodo.filter((p) => p.passos >= meta).length;
  const maior = doPeriodo.reduce((m, p) => Math.max(m, p.passos), 0);

  return (
    <Cartao titulo="Passos">
      <View style={estilos.resumo}>
        <Destaque
          valor={formatarInteiro(deHoje.passos)}
          rotulo={`de ${formatarInteiro(meta)} hoje`}
          cor="primary"
        />
        <View style={estilos.direita}>
          <ThemedText type="small" themeColor={falta === 0 ? 'sucesso' : 'textSecondary'}>
            {falta === 0 ? 'Meta batida!' : `Faltam ${formatarInteiro(falta)}`}
          </ThemedText>
          {temDistancia && deHoje.metros > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {formatarDecimal(deHoje.metros / 1000)} km
            </ThemedText>
          ) : null}
        </View>
      </View>
      <BarraProgresso fracao={meta > 0 ? deHoje.passos / meta : 0} cor="primary" />
      {!temDistancia ? <NotaPermissao tipo="Distance" onLiberar={onLiberar} /> : null}

      <View style={estilos.bloco}>
        <ThemedText type="smallBold">Últimos {dias} dias</ThemedText>
        <GraficoBarras
          pontos={doPeriodo.map((p) => ({ dia: p.dia, valor: p.passos }))}
          cor={tema.primary}
          topo={topoPassos(maior, meta)}
          rotuloEixo={rotuloEixo}
          meta={meta}
          cheia={(v) => v >= meta}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Linha tracejada: meta de {passosTexto(meta)}. Barras cheias: dias em que bateu a meta.
        </ThemedText>
      </View>

      <View style={estilos.linha}>
        <View style={estilos.coluna}>
          <Destaque
            valor={media > 0 ? formatarInteiro(media) : '—'}
            rotulo="passos por dia, em média"
            cor="primary"
          />
        </View>
        <View style={estilos.coluna}>
          <Destaque valor={`${diasNaMeta} de ${dias}`} rotulo="dias na meta" />
        </View>
      </View>
      {completos.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          A média aparece a partir de amanhã, sem contar o dia em andamento.
        </ThemedText>
      ) : null}
    </Cartao>
  );
}

/** Média de passos por dia da semana nas últimas 8 semanas, sem hoje e sem dias zerados. */
export function CartaoPassosSemana({ passos }: { passos: PassosDia[] }) {
  const hoje = chaveDia();
  const grupos = new Map<number, { soma: number; dias: number }>();
  for (const p of passos) {
    if (p.passos <= 0 || p.dia === hoje) continue;
    const d = deIsoLocal(p.dia).getDay();
    const g = grupos.get(d) ?? { soma: 0, dias: 0 };
    grupos.set(d, { soma: g.soma + p.passos, dias: g.dias + 1 });
  }
  const medias = [...grupos.entries()].map(([dia, g]) => ({
    dia,
    media: g.soma / g.dias,
  }));

  if (medias.length < 2) {
    return (
      <Cartao titulo="Dias da semana">
        <Vazio texto="Com passos em pelo menos dois dias da semana diferentes, dá para ver em quais você anda mais." />
      </Cartao>
    );
  }

  const maior = medias.reduce((a, b) => (b.media > a.media ? b : a));
  const menor = medias.reduce((a, b) => (b.media < a.media ? b : a));
  const topo = Math.max(1, maior.media);
  const temComparacao = Math.round(maior.media) !== Math.round(menor.media);

  return (
    <Cartao titulo="Dias da semana">
      {temComparacao ? (
        <ThemedText type="small">
          Você anda mais {comArtigo(maior.dia)} ({passosTexto(Math.round(maior.media))}) e menos{' '}
          {comArtigo(menor.dia)} ({passosTexto(Math.round(menor.media))}).
        </ThemedText>
      ) : null}
      <View style={estilos.lista}>
        {ORDEM_SEMANA.map((i) => {
          const m = medias.find((x) => x.dia === i);
          const destaque = temComparacao && (i === maior.dia || i === menor.dia);
          return (
            <View key={i} style={estilos.linhaSemana}>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={destaque ? 'text' : 'textSecondary'}
                style={estilos.dia}>
                {DIAS_SEMANA[i]}
              </ThemedText>
              <View style={estilos.flex}>
                <BarraProgresso fracao={m ? m.media / topo : 0} cor="primary" />
              </View>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={m ? 'text' : 'textSecondary'}
                style={estilos.valor}>
                {m ? formatarInteiro(m.media) : '—'}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Passos médios das últimas 8 semanas, só dos dias com passos e sem contar hoje.
      </ThemedText>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  resumo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  direita: { alignItems: 'flex-end', gap: Spacing.half },
  bloco: { gap: Spacing.two },
  linha: { flexDirection: 'row', gap: Spacing.three },
  coluna: { flex: 1 },
  flex: { flex: 1 },
  lista: { gap: Spacing.two },
  linhaSemana: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dia: { width: 36 },
  valor: { width: 56, textAlign: 'right' },
});
