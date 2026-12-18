import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import {
  Botao,
  BotaoHeroi,
  Cartao,
  Grupo,
  Heroi,
  Linha,
  NivelHeroi,
  NumeroHeroi,
  RotulosHeroi,
  Segmentos,
  Tela,
} from '@/components/ui';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  chaveDia,
  DIAS_SEMANA_LONGOS,
  formatarDiaCurto,
  inicioDoDia,
  somarDias,
} from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';
import type { SymbolViewProps } from 'expo-symbols';

import { atividadesRecentes, formatarDistancia, type Atividade } from './atividades';
import { CartaoAtividades } from './cartao-atividades';
import { CartaoBatimentos } from './cartao-batimentos';
import { CartaoPassos, CartaoPassosSemana } from './cartao-passos';
import { CartaoSono } from './cartao-sono';
import {
  AtualizarHealthConnect,
  CartaoSemPermissao,
  ConectarHealthConnect,
  ErroLeitura,
  SemHealthConnect,
} from './conectar-health-connect';
import {
  abrirConfiguracoes,
  batimentosPorDia,
  disponibilidade,
  formatarDuracao,
  passosPorDia,
  pedirPermissoes,
  sonoPorNoite,
  tiposLiberados,
  type BatimentosDia,
  type PassosDia,
  type SonoNoite,
  type TipoDado,
} from './health-connect';
import { lerMetaPassos, META_PASSOS_PADRAO } from './metas';

type Periodo = 'semana' | 'mes';

const DIAS_PERIODO: Record<Periodo, number> = { semana: 7, mes: 30 };
/** 8 semanas de passos, para a análise por dia da semana; os gráficos usam o final */
const DIAS_PASSOS = 56;
const DIAS_HISTORICO = 30;
const PRINCIPAIS: TipoDado[] = ['Steps', 'SleepSession', 'HeartRate', 'ExerciseSession'];

const LOJA_HEALTH_CONNECT = 'market://details?id=com.google.android.apps.healthdata';

type Estado =
  | { fase: 'carregando' }
  | { fase: 'indisponivel' }
  | { fase: 'precisa-atualizar' }
  | { fase: 'sem-permissao' }
  | { fase: 'erro' }
  | {
      fase: 'pronto';
      liberados: Set<TipoDado>;
      meta: number;
      /** `null` quando a leitura falhou */
      passos: PassosDia[] | null;
      sono: SonoNoite[] | null;
      batimentos: BatimentosDia[] | null;
      atividades: Atividade[] | null;
    };

async function tentar<T>(ler: () => Promise<T>): Promise<T | null> {
  try {
    return await ler();
  } catch {
    return null;
  }
}

async function lerTudo(db: SQLiteDatabase): Promise<Estado> {
  const disp = await disponibilidade();
  if (disp !== 'disponivel') return { fase: disp };

  const liberados = await tentar(() => tiposLiberados());
  if (!liberados) return { fase: 'erro' };
  if (!PRINCIPAIS.some((t) => liberados.has(t))) return { fase: 'sem-permissao' };

  const [meta, passos, sono, batimentos, atividades] = await Promise.all([
    lerMetaPassos(db).catch(() => META_PASSOS_PADRAO),
    tentar(() => passosPorDia(DIAS_PASSOS, liberados)),
    tentar(() => sonoPorNoite(DIAS_HISTORICO, liberados)),
    tentar(() => batimentosPorDia(DIAS_HISTORICO, liberados)),
    tentar(() => atividadesRecentes(DIAS_PASSOS, liberados)),
  ]);
  return { fase: 'pronto', liberados, meta, passos, sono, batimentos, atividades };
}

export type DetalheSaude = 'passos' | 'atividades' | 'sono' | 'batimentos';

export const TITULOS_DETALHE: Record<DetalheSaude, string> = {
  passos: 'Passos',
  atividades: 'Atividades',
  sono: 'Sono',
  batimentos: 'Batimentos',
};

type Pronto = Extract<Estado, { fase: 'pronto' }>;

const TIPO_DO_DETALHE: Record<DetalheSaude, TipoDado> = {
  passos: 'Steps',
  atividades: 'ExerciseSession',
  sono: 'SleepSession',
  batimentos: 'HeartRate',
};

const ICONES: Record<DetalheSaude, { icone: SymbolViewProps['name']; cor: ThemeColor }> = {
  passos: { icone: { ios: 'figure.walk', android: 'directions_walk' }, cor: 'primary' },
  atividades: { icone: { ios: 'figure.run', android: 'directions_run' }, cor: 'sucesso' },
  sono: { icone: { ios: 'bed.double.fill', android: 'bedtime' }, cor: 'peso' },
  batimentos: { icone: { ios: 'heart.fill', android: 'favorite' }, cor: 'perigo' },
};

/** Valor e detalhe curtos de cada linha do resumo */
function resumoDe(
  d: DetalheSaude,
  e: Pronto
): { valor?: string; detalhe?: string } | 'sem-permissao' | 'erro' {
  if (!e.liberados.has(TIPO_DO_DETALHE[d])) return 'sem-permissao';
  if (d === 'passos') {
    if (!e.passos) return 'erro';
    const semana = e.passos.slice(-7);
    const media = semana.length ? semana.reduce((s, p) => s + p.passos, 0) / semana.length : 0;
    return { valor: formatarInteiro(Math.round(media)), detalhe: 'Média dos últimos 7 dias' };
  }
  if (d === 'atividades') {
    if (!e.atividades) return 'erro';
    const limite = Date.now() - 7 * 86400000;
    const semana = e.atividades.filter((a) => a.inicio.getTime() >= limite);
    const minutos = semana.reduce((s, a) => s + a.minutos, 0);
    if (semana.length === 0) return { detalhe: 'Nenhuma nos últimos 7 dias' };
    return {
      valor: formatarDuracao(minutos),
      detalhe: `${semana.length} ${semana.length === 1 ? 'atividade' : 'atividades'} em 7 dias`,
    };
  }
  if (d === 'sono') {
    if (!e.sono) return 'erro';
    const ultima = e.sono.at(-1);
    if (!ultima) return { detalhe: 'Nenhuma noite registrada' };
    return {
      valor: formatarDuracao(ultima.minutos),
      detalhe: ultima.dia === chaveDia() ? 'Esta noite' : 'Última noite registrada',
    };
  }
  if (!e.batimentos) return 'erro';
  const ultimo = [...e.batimentos].reverse().find((b) => b.media !== null);
  if (!ultimo || ultimo.media === null) return { detalhe: 'Sem medições recentes' };
  return {
    valor: `${Math.round(ultimo.media)} bpm`,
    detalhe:
      ultimo.repouso !== null
        ? `Repouso: ${Math.round(ultimo.repouso)} bpm`
        : ultimo.dia === chaveDia()
          ? 'Média de hoje'
          : 'Média do último dia',
  };
}

/**
 * Saúde (Health Connect). Sem `detalhe`, mostra o resumo: passos de hoje no painel azul e
 * uma linha por dado. Com `detalhe`, mostra os gráficos só daquele dado.
 */
export default function TelaSaude({ detalhe }: { detalhe?: DetalheSaude }) {
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [aviso, setAviso] = useState<string | null>(null);
  // só a leitura mais recente vale, se duas se cruzarem (foco + volta do app)
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const meu = ++pedido.current;
    const novo = await lerTudo(db);
    if (meu === pedido.current) setEstado(novo);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void recarregar();
      // ao voltar das configurações do Health Connect ou do app da pulseira
      const inscricao = AppState.addEventListener('change', (s) => {
        if (s === 'active') void recarregar();
      });
      return () => inscricao.remove();
    }, [recarregar])
  );

  async function liberar() {
    setAviso(null);
    try {
      await pedirPermissoes();
    } catch {
      setAviso('Não deu para abrir as permissões. Libere pelo botão Abrir Health Connect.');
    }
    await recarregar();
  }

  function abrirHealthConnect() {
    setAviso(null);
    try {
      abrirConfiguracoes();
    } catch {
      setAviso(
        'Não deu para abrir o Health Connect. Procure por ele nas configurações do celular.'
      );
    }
  }

  async function abrirLoja() {
    try {
      await Linking.openURL(LOJA_HEALTH_CONNECT);
    } catch {
      setAviso('Não deu para abrir a Play Store. Procure por Health Connect por lá.');
    }
  }

  const avisoCartao = aviso ? (
    <ThemedText type="small" themeColor="perigo">
      {aviso}
    </ThemedText>
  ) : null;

  const dias = DIAS_PERIODO[periodo];

  return (
    <Tela
      titulo={detalhe ? TITULOS_DETALHE[detalhe] : 'Saúde'}
      subtitulo={detalhe ? undefined : 'Do relógio e da pulseira, pelo Health Connect'}
      voltar={Boolean(detalhe)}
      carregando={estado.fase === 'carregando'}>
      {avisoCartao}

      {estado.fase === 'indisponivel' ? <SemHealthConnect /> : null}

      {estado.fase === 'precisa-atualizar' ? (
        <AtualizarHealthConnect onAbrirLoja={abrirLoja} />
      ) : null}

      {estado.fase === 'erro' ? (
        <Cartao titulo="Algo deu errado">
          <ThemedText type="small">Não deu para ler o Health Connect agora.</ThemedText>
          <Botao rotulo="Tentar de novo" onPress={() => void recarregar()} />
        </Cartao>
      ) : null}

      {estado.fase === 'sem-permissao' ? (
        <ConectarHealthConnect onConectar={liberar} onAbrir={abrirHealthConnect} />
      ) : null}

      {estado.fase === 'pronto' && !detalhe ? (
        <>
          {estado.atividades ? <HeroiBike atividades={estado.atividades} /> : null}
          {estado.liberados.has('Steps') && estado.passos ? (
            <HeroiPassos passos={estado.passos} meta={estado.meta} />
          ) : null}
          <Grupo>
            {(Object.keys(TITULOS_DETALHE) as DetalheSaude[]).map((d) => {
              const r = resumoDe(d, estado);
              return (
                <Linha
                  key={d}
                  icone={ICONES[d].icone}
                  cor={ICONES[d].cor}
                  titulo={TITULOS_DETALHE[d]}
                  valor={typeof r === 'object' ? r.valor : undefined}
                  detalhe={
                    r === 'sem-permissao'
                      ? 'Toque para liberar'
                      : r === 'erro'
                        ? 'Não deu para ler agora'
                        : r.detalhe
                  }
                  onPress={
                    r === 'sem-permissao'
                      ? () => void liberar()
                      : () => router.navigate({ pathname: '/detalhes/saude', params: { tipo: d } })
                  }
                />
              );
            })}
          </Grupo>
          <Botao rotulo="Abrir Health Connect" variante="texto" onPress={abrirHealthConnect} />
        </>
      ) : null}

      {estado.fase === 'pronto' && detalhe ? (
        <>
          <Segmentos<Periodo>
            opcoes={[
              { valor: 'semana', rotulo: 'Semana' },
              { valor: 'mes', rotulo: 'Mês' },
            ]}
            valor={periodo}
            onChange={setPeriodo}
          />
          {detalhe === 'passos' ? (
            <>
              {!estado.liberados.has('Steps') ? (
                <CartaoSemPermissao titulo="Passos" tipo="Steps" onLiberar={liberar} />
              ) : estado.passos === null ? (
                <ErroLeitura titulo="Passos" oQue="os passos" />
              ) : (
                <>
                  <CartaoPassos
                    passos={estado.passos}
                    dias={dias}
                    meta={estado.meta}
                    temDistancia={estado.liberados.has('Distance')}
                    onLiberar={liberar}
                  />
                  {estado.passos.some((p) => p.passos > 0) ? (
                    <CartaoPassosSemana passos={estado.passos} />
                  ) : null}
                </>
              )}
            </>
          ) : null}
          {detalhe === 'atividades' ? (
            <>
              {!estado.liberados.has('ExerciseSession') ? (
                <CartaoSemPermissao
                  titulo="Atividades"
                  tipo="ExerciseSession"
                  onLiberar={liberar}
                />
              ) : estado.atividades === null ? (
                <ErroLeitura titulo="Atividades" oQue="as atividades" />
              ) : (
                <CartaoAtividades atividades={estado.atividades} dias={dias} />
              )}
            </>
          ) : null}
          {detalhe === 'sono' ? (
            <>
              {!estado.liberados.has('SleepSession') ? (
                <CartaoSemPermissao titulo="Sono" tipo="SleepSession" onLiberar={liberar} />
              ) : estado.sono === null ? (
                <ErroLeitura titulo="Sono" oQue="o sono" />
              ) : (
                <CartaoSono noites={estado.sono} dias={dias} />
              )}
            </>
          ) : null}
          {detalhe === 'batimentos' ? (
            <>
              {!estado.liberados.has('HeartRate') ? (
                <CartaoSemPermissao titulo="Batimentos" tipo="HeartRate" onLiberar={liberar} />
              ) : estado.batimentos === null ? (
                <ErroLeitura titulo="Batimentos" oQue="os batimentos" />
              ) : (
                <CartaoBatimentos
                  batimentos={estado.batimentos}
                  dias={dias}
                  temRepouso={estado.liberados.has('RestingHeartRate')}
                  onLiberar={liberar}
                />
              )}
            </>
          ) : null}
        </>
      ) : null}
    </Tela>
  );
}

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Pedaladas dos últimos 7 dias: quilômetros em destaque, tempo e a última saída.
 * Só aparece para quem pedalou nas últimas 8 semanas (quem só caminha não vê).
 */
function HeroiBike({ atividades }: { atividades: Atividade[] }) {
  const tema = useTheme();
  const bikes = atividades.filter((a) => a.categoria === 'bike');
  if (bikes.length === 0) return null;
  const limite = inicioDoDia(somarDias(new Date(), -6)).getTime();
  const semana = bikes.filter((a) => a.inicio.getTime() >= limite);
  const metros = semana.reduce((s, a) => s + a.metros, 0);
  const minutos = semana.reduce((s, a) => s + a.minutos, 0);
  const ultima = bikes[0];
  const diasAtras = Math.round(
    (inicioDoDia(new Date()).getTime() - inicioDoDia(ultima.inicio).getTime()) / DIA_MS
  );
  const quando =
    diasAtras === 0
      ? 'Hoje'
      : diasAtras === 1
        ? 'Ontem'
        : diasAtras < 7
          ? DIAS_SEMANA_LONGOS[ultima.inicio.getDay()].replace(/^./, (c) => c.toUpperCase())
          : formatarDiaCurto(chaveDia(ultima.inicio));
  const km = (metros / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  return (
    <Heroi tom="bike">
      <RotulosHeroi
        esquerda="Bike nos últimos 7 dias"
        direita={
          semana.length === 0
            ? 'Nenhuma pedalada'
            : `${semana.length} ${semana.length === 1 ? 'pedalada' : 'pedaladas'}`
        }
      />
      <NumeroHeroi valor={km} complemento="km" acessivel={`${km} quilômetros`} />
      <View style={estilos.bikeLinha}>
        <View style={estilos.bikeItem}>
          <ThemedText style={[estilos.bikeValor, { color: tema.onHeroi }]}>
            {minutos > 0 ? formatarDuracao(minutos) : '0 min'}
          </ThemedText>
          <ThemedText type="small" style={{ color: tema.onHeroiSuave }}>
            Tempo pedalando
          </ThemedText>
        </View>
        <View style={estilos.bikeItem}>
          <ThemedText style={[estilos.bikeValor, { color: tema.onHeroi }]}>
            {ultima.metros > 0 ? formatarDistancia(ultima.metros) : formatarDuracao(ultima.minutos)}
          </ThemedText>
          <ThemedText type="small" style={{ color: tema.onHeroiSuave }}>
            Última: {quando}
          </ThemedText>
        </View>
      </View>
      <BotaoHeroi
        rotulo="Ver pedaladas"
        onPress={() =>
          router.navigate({ pathname: '/detalhes/saude', params: { tipo: 'atividades' } })
        }
      />
    </Heroi>
  );
}

function HeroiPassos({ passos, meta }: { passos: PassosDia[]; meta: number }) {
  const hoje = passos.find((p) => p.dia === chaveDia())?.passos ?? 0;
  const falta = Math.max(0, meta - hoje);
  return (
    <Heroi>
      <RotulosHeroi
        esquerda="Passos hoje"
        direita={falta === 0 ? 'Meta batida' : `Faltam ${formatarInteiro(falta)}`}
      />
      <NumeroHeroi valor={formatarInteiro(hoje)} complemento={`de ${formatarInteiro(meta)}`} />
      <NivelHeroi fracao={meta > 0 ? hoje / meta : 0} />
    </Heroi>
  );
}

const estilos = StyleSheet.create({
  bikeLinha: { flexDirection: 'row', gap: Spacing.two },
  bikeItem: { flex: 1, gap: 2 },
  bikeValor: { fontSize: 18, lineHeight: 23, fontWeight: 600, fontVariant: ['tabular-nums'] },
});
