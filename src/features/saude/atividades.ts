/**
 * Exercícios (caminhada, bike, corrida...) lidos do Health Connect.
 *
 * O app do Strava no Android manda para o Health Connect as atividades com GPS (tempo,
 * distância e calorias), e o app da pulseira manda os exercícios que ela registra. Ler
 * daqui evita a API do Strava, que exige assinatura paga e proíbe guardar os dados.
 */
import {
  aggregateRecord,
  ExerciseType,
  readRecords,
} from 'react-native-health-connect';

import { inicioDoDia, somarDias } from '@/lib/datas';

import type { TipoDado } from './health-connect';

type TimeRangeFilter = Parameters<typeof aggregateRecord>[0]['timeRangeFilter'];

export type Categoria = 'caminhada' | 'bike' | 'corrida' | 'outro';

export const NOME_CATEGORIA: Record<Categoria, string> = {
  caminhada: 'Caminhada',
  bike: 'Bike',
  corrida: 'Corrida',
  outro: 'Outro exercício',
};

export type Atividade = {
  id: string;
  categoria: Categoria;
  /** Nome dado no Strava, se houver */
  titulo: string | null;
  inicio: Date;
  fim: Date;
  minutos: number;
  metros: number;
  kcal: number | null;
  /** App que registrou: Strava, Mi Fitness... */
  origem: string;
};

function categoria(tipo: number): Categoria {
  switch (tipo) {
    case ExerciseType.WALKING:
    case ExerciseType.HIKING:
      return 'caminhada';
    case ExerciseType.BIKING:
    case ExerciseType.BIKING_STATIONARY:
      return 'bike';
    case ExerciseType.RUNNING:
    case ExerciseType.RUNNING_TREADMILL:
      return 'corrida';
    default:
      return 'outro';
  }
}

const APPS: Record<string, string> = {
  'com.strava': 'Strava',
  'com.xiaomi.wearable': 'Mi Fitness',
  'com.mi.health': 'Mi Fitness',
  'com.xiaomi.hm.health': 'Zepp Life',
  'com.huami.watch.hmwatchmanager': 'Zepp',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.huawei.health': 'Huawei Saúde',
  'com.garmin.android.apps.connectmobile': 'Garmin',
  'app.pulso.saude': 'Pulso',
};

export function nomeDoApp(pacote: string | undefined): string {
  if (!pacote) return 'Outro app';
  return APPS[pacote] ?? pacote.split('.').at(-1) ?? pacote;
}

/** Soma de distância e calorias do próprio app que registrou o exercício, no horário dele. */
async function detalhes(
  inicio: Date,
  fim: Date,
  origem: string | undefined,
  liberados: Set<TipoDado>
): Promise<{ metros: number; kcal: number | null }> {
  const filtro: TimeRangeFilter = {
    operator: 'between',
    startTime: inicio.toISOString(),
    endTime: fim.toISOString(),
  };
  // Sem filtrar pela origem, a distância contada pela pulseira no mesmo horário somaria junto
  const origens = origem ? [origem] : undefined;
  const [distancia, ativas, totais] = await Promise.all([
    liberados.has('Distance')
      ? aggregateRecord({ recordType: 'Distance', timeRangeFilter: filtro, dataOriginFilter: origens })
      : null,
    liberados.has('ActiveCaloriesBurned')
      ? aggregateRecord({
          recordType: 'ActiveCaloriesBurned',
          timeRangeFilter: filtro,
          dataOriginFilter: origens,
        })
      : null,
    liberados.has('TotalCaloriesBurned')
      ? aggregateRecord({
          recordType: 'TotalCaloriesBurned',
          timeRangeFilter: filtro,
          dataOriginFilter: origens,
        })
      : null,
  ]);
  const kcalAtivas = ativas?.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0;
  const kcalTotais = totais?.ENERGY_TOTAL?.inKilocalories ?? 0;
  const kcal = kcalAtivas > 0 ? kcalAtivas : kcalTotais > 0 ? kcalTotais : null;
  return { metros: distancia?.DISTANCE?.inMeters ?? 0, kcal: kcal === null ? null : Math.round(kcal) };
}

/**
 * Exercícios dos últimos `n` dias, do mais recente para o mais antigo.
 * Se o mesmo treino foi gravado por dois apps (Strava e pulseira, por exemplo), fica só o
 * registro com mais distância.
 */
export async function atividadesRecentes(
  n: number,
  liberados: Set<TipoDado>
): Promise<Atividade[]> {
  if (!liberados.has('ExerciseSession')) return [];
  const filtro: TimeRangeFilter = {
    operator: 'between',
    startTime: inicioDoDia(somarDias(new Date(), -(n - 1))).toISOString(),
    endTime: new Date().toISOString(),
  };

  const sessoes = [];
  let pagina: string | undefined;
  do {
    const r = await readRecords('ExerciseSession', {
      timeRangeFilter: filtro,
      pageToken: pagina,
      pageSize: 500,
    });
    sessoes.push(...r.records);
    pagina = r.pageToken || undefined;
  } while (pagina);

  const todas: Atividade[] = await Promise.all(
    sessoes.map(async (s, i) => {
      const inicio = new Date(s.startTime);
      const fim = new Date(s.endTime);
      const origem = s.metadata?.dataOrigin;
      const { metros, kcal } = await detalhes(inicio, fim, origem, liberados);
      return {
        id: s.metadata?.id ?? `${s.startTime}-${i}`,
        categoria: categoria(s.exerciseType),
        titulo: s.title?.trim() || null,
        inicio,
        fim,
        minutos: Math.max(0, (fim.getTime() - inicio.getTime()) / 60000),
        metros,
        kcal,
        origem: nomeDoApp(origem),
      };
    })
  );

  // Duplicadas: mesma categoria e horários sobrepostos. Fica a de maior distância.
  todas.sort((a, b) => b.metros - a.metros || b.minutos - a.minutos);
  const unicas: Atividade[] = [];
  for (const a of todas) {
    const repetida = unicas.some(
      (u) => u.categoria === a.categoria && a.inicio < u.fim && a.fim > u.inicio
    );
    if (!repetida) unicas.push(a);
  }
  return unicas.sort((a, b) => b.inicio.getTime() - a.inicio.getTime());
}

/** "5,2 km" ou "800 m" */
export function formatarDistancia(metros: number): string {
  if (metros < 1000) return `${Math.round(metros)} m`;
  return `${(metros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`;
}
