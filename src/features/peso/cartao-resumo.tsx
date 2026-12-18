import { StyleSheet, View } from 'react-native';

import { Cartao, Destaque } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { chaveDia } from '@/lib/datas';
import { formatarDecimal } from '@/lib/numeros';

import type { PontoDiario } from './dados';
import { formatarKg, formatarVariacao } from './formato';

export type ResumoPeso = {
  atual: number;
  /** true se o peso atual é a pesagem da manhã de hoje */
  atualEhHoje: boolean;
  desdeInicio: number | null;
  noMes: number | null;
  sequencia: number;
  imc: number | null;
  /** atual − meta; null sem meta */
  faltaMeta: number | null;
};

/** Monta o resumo a partir da série diária (pesagem da manhã de cada dia). */
export function calcularResumo(
  serie: PontoDiario[],
  ultimaKg: number | null,
  sequencia: number,
  alturaCm: number | null,
  metaKg: number | null
): ResumoPeso | null {
  const hoje = chaveDia();
  const pontoHoje = serie.find((p) => p.dia === hoje);
  const atual = pontoHoje?.kg ?? ultimaKg;
  if (atual === null) return null;

  const diaAtual = pontoHoje ? hoje : serie[serie.length - 1]?.dia;
  const primeiro = serie[0];
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const primeiroDoMes = serie.find((p) => p.dia >= inicioMes);

  const altura = alturaCm && alturaCm > 0 ? alturaCm / 100 : null;

  return {
    atual,
    atualEhHoje: Boolean(pontoHoje),
    desdeInicio: primeiro && primeiro.dia !== diaAtual ? atual - primeiro.kg : null,
    noMes: primeiroDoMes && primeiroDoMes.dia !== diaAtual ? atual - primeiroDoMes.kg : null,
    sequencia,
    imc: altura ? atual / (altura * altura) : null,
    faltaMeta: metaKg && metaKg > 0 ? atual - metaKg : null,
  };
}

function textoMeta(falta: number): { valor: string; rotulo: string } {
  if (Math.abs(falta) < 0.05) return { valor: 'Na meta', rotulo: 'Parabéns!' };
  return {
    valor: formatarKg(Math.abs(falta)),
    rotulo: falta > 0 ? 'a perder até a meta' : 'a ganhar até a meta',
  };
}

export function CartaoResumo({ resumo }: { resumo: ResumoPeso }) {
  const meta = resumo.faltaMeta !== null ? textoMeta(resumo.faltaMeta) : null;
  return (
    <Cartao titulo="Resumo">
      <View style={estilos.grade}>
        <View style={estilos.item}>
          <Destaque
            valor={formatarKg(resumo.atual)}
            rotulo={resumo.atualEhHoje ? 'Primeira de hoje' : 'Última pesagem'}
            cor="peso"
          />
        </View>
        <View style={estilos.item}>
          <Destaque
            valor={String(resumo.sequencia)}
            rotulo={resumo.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}
          />
        </View>
        {resumo.desdeInicio !== null ? (
          <View style={estilos.item}>
            <Destaque valor={formatarVariacao(resumo.desdeInicio)} rotulo="desde o início" />
          </View>
        ) : null}
        {resumo.noMes !== null ? (
          <View style={estilos.item}>
            <Destaque valor={formatarVariacao(resumo.noMes)} rotulo="neste mês" />
          </View>
        ) : null}
        {resumo.imc !== null ? (
          <View style={estilos.item}>
            <Destaque valor={formatarDecimal(resumo.imc)} rotulo="IMC" />
          </View>
        ) : null}
        {meta ? (
          <View style={estilos.item}>
            <Destaque valor={meta.valor} rotulo={meta.rotulo} />
          </View>
        ) : null}
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.three },
  item: { width: '50%', paddingRight: Spacing.two },
});
