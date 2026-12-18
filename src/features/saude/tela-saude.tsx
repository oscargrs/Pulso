import { useCallback, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Segmentos, Tela } from '@/components/ui';

import { atividadesRecentes, type Atividade } from './atividades';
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

export default function TelaSaude() {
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
      titulo="Saúde"
      subtitulo="Dados do Health Connect"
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

      {estado.fase === 'pronto' ? (
        <>
          <Segmentos<Periodo>
            opcoes={[
              { valor: 'semana', rotulo: 'Semana' },
              { valor: 'mes', rotulo: 'Mês' },
            ]}
            valor={periodo}
            onChange={setPeriodo}
          />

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

          {!estado.liberados.has('ExerciseSession') ? (
            <CartaoSemPermissao titulo="Atividades" tipo="ExerciseSession" onLiberar={liberar} />
          ) : estado.atividades === null ? (
            <ErroLeitura titulo="Atividades" oQue="as atividades" />
          ) : (
            <CartaoAtividades atividades={estado.atividades} dias={dias} />
          )}

          {!estado.liberados.has('SleepSession') ? (
            <CartaoSemPermissao titulo="Sono" tipo="SleepSession" onLiberar={liberar} />
          ) : estado.sono === null ? (
            <ErroLeitura titulo="Sono" oQue="o sono" />
          ) : (
            <CartaoSono noites={estado.sono} dias={dias} />
          )}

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

          <Botao rotulo="Abrir Health Connect" variante="texto" onPress={abrirHealthConnect} />
        </>
      ) : null}
    </Tela>
  );
}
