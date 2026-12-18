import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Botao, BotaoIcone, Cartao, Destaque, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buscarPerfil } from '@/db/perfil';
import { adicionarAgua, totalAguaDoDia } from '@/features/agua/dados';
import { metaKcal, totaisDoDia, type Macros } from '@/features/alimentacao/dados';
import { CartaoSequencias } from '@/features/metas/cartao-sequencias';
import { sequenciasLocais, sequenciasSaude, type Sequencia } from '@/features/metas/sequencias';
import { tendenciaSemanal, ultimaPesagem, type Pesagem } from '@/features/peso/dados';
import {
  formatarDuracao,
  passosPorDia,
  sonoPorNoite,
  tiposLiberados,
  type SonoNoite,
} from '@/features/saude/health-connect';
import { lerMetaPassos } from '@/features/saude/metas';
import { chaveDia, DIAS_SEMANA_LONGOS, formatarHora } from '@/lib/datas';
import { formatarDecimal, formatarInteiro, formatarMl } from '@/lib/numeros';

type Resumo = {
  nome: string;
  aguaMl: number;
  metaAguaMl: number;
  pesagem: Pesagem | null;
  tendencia: number | null;
  comida: Macros;
  metaKcal: number | null;
};

/** Só aparece quando a pulseira está conectada pelo Health Connect. */
type Saude = { passos: number | null; metaPassos: number; sono: SonoNoite | null };

async function carregarSaude(
  db: Parameters<typeof lerMetaPassos>[0]
): Promise<{ saude: Saude | null; sequencias: Sequencia[] }> {
  try {
    const liberados = await tiposLiberados();
    const sequencias = await sequenciasSaude(db, liberados).catch(() => []);
    if (!liberados.has('Steps') && !liberados.has('SleepSession')) return { saude: null, sequencias };
    const [passos, noites, metaPassos] = await Promise.all([
      liberados.has('Steps') ? passosPorDia(1, liberados) : null,
      sonoPorNoite(1, liberados),
      lerMetaPassos(db),
    ]);
    return {
      saude: {
        passos: passos ? (passos[0]?.passos ?? 0) : null,
        metaPassos,
        sono: noites.at(-1) ?? null,
      },
      sequencias,
    };
  } catch {
    // Health Connect fora do ar não pode travar a tela Hoje
    return { saude: null, sequencias: [] };
  }
}

function saudacao(nome: string) {
  const h = new Date().getHours();
  const parte = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return nome ? `${parte}, ${nome}` : parte;
}

export default function TelaHoje() {
  const db = useSQLiteContext();
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [saude, setSaude] = useState<Saude | null>(null);
  const [sequencias, setSequencias] = useState<Sequencia[]>([]);
  const [sequenciasHc, setSequenciasHc] = useState<Sequencia[]>([]);

  const carregar = useCallback(async () => {
    const [perfil, aguaMl, pesagem, tendencia, comida, meta, locais] = await Promise.all([
      buscarPerfil(db),
      totalAguaDoDia(db, chaveDia()),
      ultimaPesagem(db),
      tendenciaSemanal(db),
      totaisDoDia(db, chaveDia()),
      metaKcal(db),
      sequenciasLocais(db),
    ]);
    setSequencias(locais);
    setResumo({
      nome: perfil.nome,
      aguaMl,
      metaAguaMl: perfil.meta_agua_ml,
      pesagem,
      tendencia,
      comida,
      metaKcal: meta?.kcal ?? null,
    });
    // Carrega depois, sem segurar o resto da tela
    const hc = await carregarSaude(db);
    setSaude(hc.saude);
    setSequenciasHc(hc.sequencias);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const beber = async (ml: number) => {
    await adicionarAgua(db, ml);
    await carregar();
  };

  const hoje = new Date();
  const dataTexto = `${DIAS_SEMANA_LONGOS[hoje.getDay()]}, ${hoje.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  })}`;

  return (
    <Tela
      titulo={saudacao(resumo?.nome ?? '')}
      subtitulo={dataTexto}
      carregando={!resumo}
      acao={
        <BotaoIcone
          icone={{ ios: 'gearshape', android: 'settings' }}
          rotulo="Ajustes"
          onPress={() => router.navigate('/ajustes')}
        />
      }>
      {resumo ? (
        <>
          <Cartao titulo="Água">
            <View style={estilos.linha}>
              <Destaque
                valor={formatarMl(resumo.aguaMl)}
                rotulo={`de ${formatarMl(resumo.metaAguaMl)}`}
                cor="agua"
              />
              <ThemedText type="small" themeColor="textSecondary">
                {resumo.aguaMl >= resumo.metaAguaMl
                  ? 'Meta batida'
                  : `Faltam ${formatarMl(resumo.metaAguaMl - resumo.aguaMl)}`}
              </ThemedText>
            </View>
            <BarraProgresso fracao={resumo.aguaMl / resumo.metaAguaMl} cor="agua" />
            <View style={estilos.botoes}>
              <Botao rotulo="+200 ml" variante="secundario" onPress={() => beber(200)} style={estilos.flex} />
              <Botao rotulo="+500 ml" variante="secundario" onPress={() => beber(500)} style={estilos.flex} />
              <Botao rotulo="Mais" cor="agua" onPress={() => router.navigate('/agua')} style={estilos.flex} />
            </View>
          </Cartao>

          <Cartao titulo="Comida">
            <View style={estilos.linha}>
              <Destaque
                valor={`${formatarInteiro(resumo.comida.kcal)} kcal`}
                rotulo={resumo.metaKcal ? `de ${formatarInteiro(resumo.metaKcal)} kcal` : 'hoje'}
                cor="comida"
              />
              <ThemedText type="small" themeColor="textSecondary" style={estilos.direita}>
                P {formatarInteiro(resumo.comida.proteina_g)} g · C {formatarInteiro(resumo.comida.carbo_g)} g
                {'\n'}G {formatarInteiro(resumo.comida.gordura_g)} g
              </ThemedText>
            </View>
            {resumo.metaKcal ? (
              <BarraProgresso fracao={resumo.comida.kcal / resumo.metaKcal} cor="comida" />
            ) : null}
            <Botao rotulo="Registrar refeição" cor="comida" onPress={() => router.navigate('/comida')} />
          </Cartao>

          <Cartao titulo="Peso">
            {resumo.pesagem ? (
              <View style={estilos.linha}>
                <Destaque
                  valor={`${formatarDecimal(resumo.pesagem.kg)} kg`}
                  rotulo={
                    resumo.pesagem.data_hora.startsWith(chaveDia())
                      ? `Hoje às ${formatarHora(resumo.pesagem.data_hora)}`
                      : 'Última pesagem'
                  }
                  cor="peso"
                />
                {resumo.tendencia !== null ? (
                  <ThemedText type="small" themeColor="textSecondary" style={estilos.direita}>
                    {resumo.tendencia > 0 ? '+' : ''}
                    {formatarDecimal(resumo.tendencia)} kg{'\n'}na semana
                  </ThemedText>
                ) : null}
              </View>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Nenhuma pesagem ainda.
              </ThemedText>
            )}
            <Botao rotulo="Registrar peso" cor="peso" onPress={() => router.navigate('/peso')} />
          </Cartao>

          {sequencias.length > 0 ? (
            <CartaoSequencias sequencias={[...sequencias, ...sequenciasHc]} />
          ) : null}

          {saude ? (
            <Cartao titulo="Saúde">
              <View style={estilos.linha}>
                {saude.passos !== null ? (
                  <Destaque
                    valor={formatarInteiro(saude.passos)}
                    rotulo={`passos de ${formatarInteiro(saude.metaPassos)}`}
                    cor="primary"
                  />
                ) : null}
                <ThemedText type="small" themeColor="textSecondary" style={estilos.direita}>
                  {saude.sono
                    ? `Dormiu ${formatarDuracao(saude.sono.minutos)}\nesta noite`
                    : 'Sem sono\nregistrado hoje'}
                </ThemedText>
              </View>
              {saude.passos !== null ? (
                <BarraProgresso fracao={saude.passos / saude.metaPassos} cor="primary" />
              ) : null}
              <Botao
                rotulo="Ver passos, sono e batimentos"
                variante="secundario"
                onPress={() => router.navigate('/saude')}
              />
            </Cartao>
          ) : null}
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  botoes: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  direita: { textAlign: 'right' },
});
