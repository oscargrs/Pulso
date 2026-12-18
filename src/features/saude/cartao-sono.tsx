import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Destaque, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  chaveDia,
  formatarDiaComSemana,
  formatarHora,
  paraIsoLocal,
  ultimosDias,
} from '@/lib/datas';

import { DICA_SINCRONIZAR } from './conectar-health-connect';
import { GraficoBarras } from './grafico-barras';
import { formatarDuracao, type SonoNoite } from './health-connect';

const hhmm = (d: Date) => formatarHora(paraIsoLocal(d));

/** Topo em horas inteiras: 4 faixas iguais, acima de 8 h e da maior noite */
function topoHoras(maior: number): number {
  const alvo = Math.max(maior, 8) * 1.1;
  return Math.max(1, Math.ceil(alvo / 4)) * 4;
}

function rotuloEixo(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '0';
  return `${Math.round(n)} h`;
}

/** `noites` cobre os últimos 30 dias; o gráfico usa só os `dias` finais. */
export function CartaoSono({ noites, dias }: { noites: SonoNoite[]; dias: number }) {
  const tema = useTheme();

  if (noites.length === 0) {
    return (
      <Cartao titulo="Sono">
        <Vazio texto={DICA_SINCRONIZAR} />
      </Cartao>
    );
  }

  const hoje = chaveDia();
  const ultima = noites.find((n) => n.dia === hoje) ?? noites[noites.length - 1];
  const rotuloNoite =
    ultima.dia === hoje ? 'Última noite' : `Última registrada: ${formatarDiaComSemana(ultima.dia)}`;

  const fases = [
    { nome: 'Leve', minutos: ultima.leve, cor: tema.agua },
    { nome: 'Profundo', minutos: ultima.profundo, cor: tema.peso },
    { nome: 'REM', minutos: ultima.rem, cor: tema.comida },
    { nome: 'Acordado', minutos: ultima.acordado, cor: tema.textSecondary },
  ];
  const temFases = ultima.leve + ultima.profundo + ultima.rem > 0;
  const somaFases = fases.reduce((s, f) => s + f.minutos, 0);

  const porDia = new Map(noites.map((n) => [n.dia, n.minutos]));
  const pontos = ultimosDias(dias).map((dia) => ({
    dia,
    valor: Math.round(((porDia.get(dia) ?? 0) / 60) * 10) / 10,
  }));
  // média em minutos das noites com registro no período (a de hoje já terminou)
  const comSono = pontos.filter((p) => p.valor > 0);
  const minutosPeriodo = pontos.map((p) => porDia.get(p.dia) ?? 0).filter((m) => m > 0);
  const media =
    minutosPeriodo.length > 0
      ? minutosPeriodo.reduce((s, m) => s + m, 0) / minutosPeriodo.length
      : 0;
  const maior = pontos.reduce((m, p) => Math.max(m, p.valor), 0);

  return (
    <Cartao titulo="Sono">
      <ThemedText type="small" themeColor="textSecondary">
        {rotuloNoite}
      </ThemedText>
      <View style={estilos.resumo}>
        <Destaque valor={formatarDuracao(ultima.minutos)} rotulo="dormindo" cor="peso" />
        <View style={estilos.direita}>
          <ThemedText type="smallBold">
            {hhmm(ultima.inicio)} → {hhmm(ultima.fim)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            deitou → acordou
          </ThemedText>
        </View>
      </View>

      {temFases ? (
        <View style={estilos.bloco}>
          <View
            style={[estilos.empilhada, { backgroundColor: tema.backgroundSelected }]}
            accessibilityLabel={fases
              .map((f) => `${f.nome} ${formatarDuracao(f.minutos)}`)
              .join(', ')}>
            {fases.map((f) =>
              f.minutos > 0 ? (
                <View
                  key={f.nome}
                  style={{
                    flex: f.minutos / somaFases,
                    backgroundColor: f.cor,
                  }}
                />
              ) : null
            )}
          </View>
          <View style={estilos.lista}>
            {fases.map((f) => (
              <View key={f.nome} style={estilos.linhaLegenda}>
                <View style={[estilos.bolinha, { backgroundColor: f.cor }]} />
                <ThemedText type="small" style={estilos.flex}>
                  {f.nome}
                </ThemedText>
                <ThemedText type="smallBold">{formatarDuracao(f.minutos)}</ThemedText>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={estilos.bloco}>
        <ThemedText type="smallBold">Últimos {dias} dias</ThemedText>
        {comSono.length === 0 ? (
          <Vazio texto="Nenhuma noite registrada neste período." />
        ) : (
          <GraficoBarras
            pontos={pontos}
            cor={tema.peso}
            topo={topoHoras(maior)}
            rotuloEixo={rotuloEixo}
          />
        )}
      </View>

      <View style={estilos.linha}>
        <View style={estilos.coluna}>
          <Destaque
            valor={media > 0 ? formatarDuracao(media) : '—'}
            rotulo="por noite, em média"
            cor="peso"
          />
        </View>
        <View style={estilos.coluna}>
          <Destaque valor={`${comSono.length} de ${dias}`} rotulo="noites registradas" />
        </View>
      </View>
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
});
