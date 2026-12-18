import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  BotaoHeroi,
  BotaoIcone,
  Grupo,
  Heroi,
  Linha,
  NivelHeroi,
  NumeroHeroi,
  RotulosHeroi,
  Tela,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buscarPerfil } from '@/db/perfil';
import { adicionarAgua, totalAguaDoDia } from '@/features/agua/dados';
import { metaKcal, totaisDoDia, type Macros } from '@/features/alimentacao/dados';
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
import { chaveDia, DIAS_SEMANA_LONGOS } from '@/lib/datas';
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
    if (!liberados.has('Steps') && !liberados.has('SleepSession'))
      return { saude: null, sequencias };
    const [passos, noites, metaPassos] = await Promise.all([
      liberados.has('Steps') ? passosPorDia(1, liberados) : null,
      liberados.has('SleepSession') ? sonoPorNoite(1, liberados) : [],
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

/** "Água 6 · Comida 11" — as sequências em andamento, maiores primeiro */
function resumoSequencias(lista: Sequencia[]): string {
  const ativas = lista.filter((s) => s.atual > 0).sort((a, b) => b.atual - a.atual);
  if (ativas.length === 0) return 'Cumpra uma meta hoje para começar';
  return ativas
    .slice(0, 3)
    .map((s) => `${s.nome.split(' ')[0]} ${s.atual}${s.unidade === 'semana' ? ' sem.' : ''}`)
    .join(' · ');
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

  const falta = resumo ? Math.max(0, resumo.metaAguaMl - resumo.aguaMl) : 0;
  const fracao = resumo ? Math.min(1, resumo.aguaMl / resumo.metaAguaMl) : 0;
  const todas = [...sequencias, ...sequenciasHc];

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
          <Heroi>
            <RotulosHeroi
              esquerda="Água hoje"
              direita={falta === 0 ? 'Meta batida' : `Faltam ${formatarMl(falta)}`}
            />
            <NumeroHeroi
              valor={formatarMl(resumo.aguaMl)}
              complemento={`de ${formatarMl(resumo.metaAguaMl)}`}
            />
            <NivelHeroi fracao={fracao} />
            <View style={estilos.botoes}>
              <BotaoHeroi rotulo="+200 ml" onPress={() => beber(200)} style={estilos.flex} />
              <BotaoHeroi rotulo="+500 ml" onPress={() => beber(500)} style={estilos.flex} />
              <BotaoHeroi
                rotulo="Outro"
                acessivel="Outra quantidade de água"
                secundario
                onPress={() => router.navigate('/agua')}
                style={estilos.flex}
              />
            </View>
          </Heroi>

          <Grupo titulo="Seu dia">
            <Linha
              icone={{ ios: 'fork.knife', android: 'restaurant' }}
              cor="comida"
              titulo="Comida"
              valor={
                resumo.comida.kcal === 0
                  ? 'Nada ainda'
                  : `${formatarInteiro(resumo.comida.kcal)} kcal`
              }
              detalhe={
                resumo.metaKcal && resumo.comida.kcal > 0
                  ? `de ${formatarInteiro(resumo.metaKcal)} kcal`
                  : undefined
              }
              onPress={() => router.navigate('/comida')}
            />
            <Linha
              icone={{ ios: 'scalemass', android: 'monitor_weight' }}
              cor="peso"
              titulo="Peso"
              valor={resumo.pesagem ? `${formatarDecimal(resumo.pesagem.kg)} kg` : 'Sem pesagem'}
              detalhe={
                resumo.tendencia !== null
                  ? `${resumo.tendencia > 0 ? '+' : ''}${formatarDecimal(resumo.tendencia)} kg na semana`
                  : undefined
              }
              onPress={() => router.navigate('/peso')}
            />
            {saude && saude.passos !== null ? (
              <Linha
                icone={{ ios: 'figure.walk', android: 'directions_walk' }}
                cor="primary"
                titulo="Passos"
                valor={formatarInteiro(saude.passos)}
                detalhe={
                  saude.passos >= saude.metaPassos
                    ? 'Meta batida'
                    : `Meta: ${formatarInteiro(saude.metaPassos)}`
                }
                onPress={() => router.navigate('/saude')}
              />
            ) : null}
            {saude && saude.sono ? (
              <Linha
                icone={{ ios: 'bed.double.fill', android: 'bedtime' }}
                cor="peso"
                titulo="Sono"
                valor={formatarDuracao(saude.sono.minutos)}
                detalhe="Esta noite"
                onPress={() => router.navigate('/saude')}
              />
            ) : null}
          </Grupo>

          {todas.length > 0 ? (
            <Grupo>
              <Linha
                icone={{ ios: 'flame.fill', android: 'local_fire_department' }}
                cor="comida"
                titulo="Sequências"
                detalhe={resumoSequencias(todas)}
                onPress={() => router.navigate('/sequencias')}
              />
            </Grupo>
          ) : null}
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  botoes: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
  flex: { flex: 1 },
});
