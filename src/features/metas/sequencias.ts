import type { SQLiteDatabase } from 'expo-sqlite';

import { buscarPerfil } from '@/db/perfil';
import { atividadesRecentes } from '@/features/saude/atividades';
import { passosPorDia, type TipoDado } from '@/features/saude/health-connect';
import { lerMetaExercicioSemana, lerMetaPassos } from '@/features/saude/metas';
import { chaveDia, inicioDoDia, somarDias, ultimosDias } from '@/lib/datas';
import { formatarInteiro, formatarMl } from '@/lib/numeros';

/**
 * Sequências: quantos dias (ou semanas) seguidos a meta foi cumprida.
 *
 * Regras:
 * - Se a meta de hoje ainda não foi cumprida, a sequência conta até ontem. Ela só "quebra"
 *   quando um dia inteiro passa sem cumprir. Assim ninguém acorda com a sequência zerada.
 * - O histórico é comparado com a meta ATUAL. Se você mudar a meta de água de 2 L para 3 L,
 *   os dias antigos passam a ser julgados pelos 3 L (simples e fácil de entender).
 * - Recorde: a maior sequência no histórico disponível (1 ano no Pulso; para os dados do
 *   Health Connect, o que ele deixa ler, em geral algumas semanas antes da conexão).
 */

export type IdMeta = 'agua' | 'comida' | 'peso' | 'passos' | 'exercicio';

export type Sequencia = {
  id: IdMeta;
  nome: string;
  unidade: 'dia' | 'semana';
  atual: number;
  recorde: number;
  /** Meta do período atual (hoje ou esta semana) já cumprida */
  feitoAgora: boolean;
  /** Os últimos 7 períodos, do mais antigo ao atual */
  ultimos: boolean[];
  /** O que falta no período atual, ou a confirmação de que está feito */
  situacao: string;
  /** Nunca cumpriu a meta: mostra um convite em vez de "0 dias" */
  nunca: boolean;
};

const DIAS_HISTORICO = 365;
const DIAS_HEALTH_CONNECT = 90;
const SEMANAS_EXERCICIO = 13;

/** `ok` do período mais antigo ao atual (o último é hoje ou esta semana). */
export function calcularSequencia(ok: boolean[]) {
  const n = ok.length;
  const feitoAgora = n > 0 && ok[n - 1];
  let i = feitoAgora ? n - 1 : n - 2;
  let atual = 0;
  while (i >= 0 && ok[i]) {
    atual++;
    i--;
  }
  let recorde = 0;
  let corrida = 0;
  for (const v of ok) {
    corrida = v ? corrida + 1 : 0;
    recorde = Math.max(recorde, corrida);
  }
  return {
    atual,
    recorde,
    feitoAgora,
    ultimos: ok.slice(-7),
    nunca: recorde === 0,
  };
}

/** Segunda-feira (início) da semana de `d` */
export function inicioDaSemana(d: Date): Date {
  const dia = inicioDoDia(d);
  return somarDias(dia, -((dia.getDay() + 6) % 7));
}

async function diasComRegistro(db: SQLiteDatabase, tabela: 'refeicoes' | 'pesagens', desde: string) {
  const linhas = await db.getAllAsync<{ dia: string }>(
    `SELECT DISTINCT substr(data_hora, 1, 10) AS dia FROM ${tabela} WHERE data_hora >= ?`,
    [desde]
  );
  return new Set(linhas.map((l) => l.dia));
}

/** Água, comida e peso: dados do próprio Pulso, rápidos de ler. */
export async function sequenciasLocais(db: SQLiteDatabase): Promise<Sequencia[]> {
  const dias = ultimosDias(DIAS_HISTORICO);
  const desde = dias[0];
  const hoje = dias.at(-1)!;

  const [perfil, agua, refeicoes, pesagens] = await Promise.all([
    buscarPerfil(db),
    db.getAllAsync<{ dia: string; ml: number }>(
      `SELECT substr(data_hora, 1, 10) AS dia, SUM(ml) AS ml FROM agua_registros
       WHERE data_hora >= ? GROUP BY dia`,
      [desde]
    ),
    diasComRegistro(db, 'refeicoes', desde),
    diasComRegistro(db, 'pesagens', desde),
  ]);

  const mlPorDia = new Map(agua.map((a) => [a.dia, a.ml]));
  const metaAgua = perfil.meta_agua_ml;
  const aguaHoje = mlPorDia.get(hoje) ?? 0;

  const sAgua = calcularSequencia(dias.map((d) => (mlPorDia.get(d) ?? 0) >= metaAgua));
  const sComida = calcularSequencia(dias.map((d) => refeicoes.has(d)));
  const sPeso = calcularSequencia(dias.map((d) => pesagens.has(d)));

  return [
    {
      id: 'agua',
      nome: 'Água',
      unidade: 'dia',
      ...sAgua,
      situacao: sAgua.feitoAgora
        ? `Meta de ${formatarMl(metaAgua)} batida hoje`
        : `Faltam ${formatarMl(metaAgua - aguaHoje)} hoje`,
    },
    {
      id: 'comida',
      nome: 'Comida registrada',
      unidade: 'dia',
      ...sComida,
      situacao: sComida.feitoAgora ? 'Registrou hoje' : 'Registre uma refeição hoje',
    },
    {
      id: 'peso',
      nome: 'Pesagem',
      unidade: 'dia',
      ...sPeso,
      situacao: sPeso.feitoAgora ? 'Pesou hoje' : 'Pese-se hoje',
    },
  ];
}

/**
 * Passos (meta por dia) e exercício (minutos por semana), do Health Connect.
 * Só entram os tipos liberados; pode demorar mais, por isso é separado.
 */
export async function sequenciasSaude(
  db: SQLiteDatabase,
  liberados: Set<TipoDado>
): Promise<Sequencia[]> {
  const lista: Sequencia[] = [];

  if (liberados.has('Steps')) {
    const [passos, meta] = await Promise.all([
      passosPorDia(DIAS_HEALTH_CONNECT, liberados),
      lerMetaPassos(db),
    ]);
    const s = calcularSequencia(passos.map((p) => p.passos >= meta));
    const hoje = passos.at(-1)?.passos ?? 0;
    lista.push({
      id: 'passos',
      nome: 'Passos',
      unidade: 'dia',
      ...s,
      situacao: s.feitoAgora
        ? `${formatarInteiro(meta)} passos batidos hoje`
        : `Faltam ${formatarInteiro(meta - hoje)} passos hoje`,
    });
  }

  if (liberados.has('ExerciseSession')) {
    const [atividades, meta] = await Promise.all([
      atividadesRecentes(SEMANAS_EXERCICIO * 7, liberados),
      lerMetaExercicioSemana(db),
    ]);
    const estaSemana = inicioDaSemana(new Date());
    const semanas = Array.from({ length: SEMANAS_EXERCICIO }, (_, i) =>
      chaveDia(somarDias(estaSemana, -7 * (SEMANAS_EXERCICIO - 1 - i)))
    );
    const minutos = new Map<string, number>();
    for (const a of atividades) {
      const k = chaveDia(inicioDaSemana(a.inicio));
      minutos.set(k, (minutos.get(k) ?? 0) + a.minutos);
    }
    const s = calcularSequencia(semanas.map((k) => (minutos.get(k) ?? 0) >= meta));
    const feitos = Math.round(minutos.get(semanas.at(-1)!) ?? 0);
    lista.push({
      id: 'exercicio',
      nome: 'Exercício',
      unidade: 'semana',
      ...s,
      situacao: s.feitoAgora
        ? `${formatarInteiro(meta)} min batidos nesta semana`
        : `${formatarInteiro(feitos)} de ${formatarInteiro(meta)} min nesta semana`,
    });
  }

  return lista;
}

/** "5 dias seguidos", "1 semana seguida" */
export function textoSequencia(n: number, unidade: 'dia' | 'semana'): string {
  if (unidade === 'dia') return `${n} ${n === 1 ? 'dia seguido' : 'dias seguidos'}`;
  return `${n} ${n === 1 ? 'semana seguida' : 'semanas seguidas'}`;
}
