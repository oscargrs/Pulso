import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { DIAS_SEMANA, DIAS_SEMANA_LONGOS } from '@/lib/datas';
import { formatarMl } from '@/lib/numeros';

import type { MediaDiaSemana } from './dados';

// segunda primeiro, como no calendário brasileiro
const ORDEM = [1, 2, 3, 4, 5, 6, 0];

/** "na segunda", "no sábado" */
function comArtigo(dia: number): string {
  return `${dia === 0 || dia === 6 ? 'no' : 'na'} ${DIAS_SEMANA_LONGOS[dia]}`;
}

export function DiasSemanaAgua({ medias }: { medias: MediaDiaSemana[] }) {
  const comDados = medias.filter((m) => m.dias > 0);

  if (comDados.length === 0) {
    return (
      <Cartao titulo="Dias da semana">
        <Vazio texto="Registre água por alguns dias para ver em que dia você bebe mais." />
      </Cartao>
    );
  }

  const maior = comDados.reduce((a, b) => (b.media > a.media ? b : a));
  const menor = comDados.reduce((a, b) => (b.media < a.media ? b : a));
  const topo = Math.max(1, maior.media);
  const temComparacao = comDados.length >= 2 && maior.media !== menor.media;

  return (
    <Cartao titulo="Dias da semana">
      {temComparacao ? (
        <ThemedText type="small">
          Você bebe mais {comArtigo(maior.diaSemana)} ({formatarMl(maior.media)}) e menos{' '}
          {comArtigo(menor.diaSemana)} ({formatarMl(menor.media)}).
        </ThemedText>
      ) : null}
      <View style={estilos.lista}>
        {ORDEM.map((i) => {
          const m = medias.find((x) => x.diaSemana === i);
          const destaque = temComparacao && (i === maior.diaSemana || i === menor.diaSemana);
          return (
            <View key={i} style={estilos.linha}>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={destaque ? 'text' : 'textSecondary'}
                style={estilos.dia}>
                {DIAS_SEMANA[i]}
              </ThemedText>
              <View style={estilos.barra}>
                <BarraProgresso fracao={m && m.dias > 0 ? m.media / topo : 0} cor="agua" />
              </View>
              <ThemedText
                type={destaque ? 'smallBold' : 'small'}
                themeColor={m && m.dias > 0 ? 'text' : 'textSecondary'}
                style={estilos.valor}>
                {m && m.dias > 0 ? formatarMl(m.media) : '—'}
              </ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Média das últimas 8 semanas, só dos dias com registro.
      </ThemedText>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: Spacing.two },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dia: { width: 36 },
  barra: { flex: 1 },
  valor: { width: 64, textAlign: 'right' },
});
