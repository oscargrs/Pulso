/**
 * Leitura do Health Connect: passos, distância, sono e batimentos.
 *
 * Nada daqui é copiado para o banco do Pulso. O Health Connect já guarda tudo no próprio
 * celular, então cada tela lê na hora. Assim não há sincronização para dar errado, e o que
 * a pulseira corrigir depois aparece sozinho.
 */
import {
  aggregateGroupByPeriod,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
  SleepStageType,
  type Permission,
} from 'react-native-health-connect';

import { chaveDia, inicioDoDia, somarDias, ultimosDias } from '@/lib/datas';

export type TipoDado =
  | 'Steps'
  | 'Distance'
  | 'SleepSession'
  | 'HeartRate'
  | 'RestingHeartRate'
  | 'ExerciseSession'
  | 'ActiveCaloriesBurned'
  | 'TotalCaloriesBurned';

const TIPOS: TipoDado[] = [
  'Steps',
  'Distance',
  'SleepSession',
  'HeartRate',
  'RestingHeartRate',
  'ExerciseSession',
  'ActiveCaloriesBurned',
  'TotalCaloriesBurned',
];

const PERMISSOES: Permission[] = TIPOS.map((recordType) => ({ accessType: 'read', recordType }));

export const NOME_TIPO: Record<TipoDado, string> = {
  Steps: 'Passos',
  Distance: 'Distância',
  SleepSession: 'Sono',
  HeartRate: 'Batimentos',
  RestingHeartRate: 'Batimentos em repouso',
  ExerciseSession: 'Exercícios',
  ActiveCaloriesBurned: 'Calorias em atividade',
  TotalCaloriesBurned: 'Calorias totais',
};

export type Disponibilidade = 'disponivel' | 'precisa-atualizar' | 'indisponivel';

let iniciado = false;

/** Confere se o Health Connect existe no celular e prepara a biblioteca. */
export async function disponibilidade(): Promise<Disponibilidade> {
  try {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
      return 'precisa-atualizar';
    }
    if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) return 'indisponivel';
    if (!iniciado) iniciado = await initialize();
    return iniciado ? 'disponivel' : 'indisponivel';
  } catch {
    return 'indisponivel';
  }
}

/** Tipos de dado que o usuário liberou para o Pulso. */
export async function tiposLiberados(): Promise<Set<TipoDado>> {
  if ((await disponibilidade()) !== 'disponivel') return new Set();
  const concedidas = await getGrantedPermissions();
  return new Set(
    concedidas
      .filter((p) => p.accessType === 'read' && TIPOS.includes(p.recordType as TipoDado))
      .map((p) => p.recordType as TipoDado)
  );
}

/** Abre a tela do sistema para liberar a leitura. Devolve o que ficou liberado. */
export async function pedirPermissoes(): Promise<Set<TipoDado>> {
  if ((await disponibilidade()) !== 'disponivel') return new Set();
  await requestPermission(PERMISSOES);
  return tiposLiberados();
}

export function abrirConfiguracoes() {
  openHealthConnectSettings();
}

// ---------- Leitura ----------

export type PassosDia = { dia: string; passos: number; metros: number };
export type BatimentosDia = {
  dia: string;
  media: number | null;
  minimo: number | null;
  maximo: number | null;
  repouso: number | null;
};
export type SonoNoite = {
  /** Dia em que a pessoa acordou */
  dia: string;
  inicio: Date;
  fim: Date;
  /** Tempo dormindo, sem os períodos acordado */
  minutos: number;
  leve: number;
  profundo: number;
  rem: number;
  acordado: number;
};

/** Intervalo dos últimos `n` dias, de meia-noite até agora, no formato que a biblioteca pede. */
function intervalo(n: number) {
  const inicio = inicioDoDia(somarDias(new Date(), -(n - 1)));
  return {
    operator: 'between' as const,
    startTime: inicio.toISOString(),
    endTime: new Date().toISOString(),
  };
}

/**
 * Nos agrupamentos por dia, o Health Connect devolve a data local sem fuso
 * ("2026-12-18T00:00"). Por segurança, aceita também um instante com fuso.
 */
function diaDoGrupo(inicio: string): string {
  return /[zZ]|[+-]\d{2}:?\d{2}$/.test(inicio) ? chaveDia(new Date(inicio)) : inicio.slice(0, 10);
}

/** Um dia por posição, do mais antigo para hoje, com os dias sem dado preenchidos. */
function preencher<T extends { dia: string }>(n: number, achados: T[], vazio: (dia: string) => T) {
  const porDia = new Map(achados.map((a) => [a.dia, a]));
  return ultimosDias(n).map((dia) => porDia.get(dia) ?? vazio(dia));
}

export async function passosPorDia(n: number, liberados: Set<TipoDado>): Promise<PassosDia[]> {
  const fatia = { period: 'DAYS' as const, length: 1 };
  const [passos, distancia] = await Promise.all([
    liberados.has('Steps')
      ? aggregateGroupByPeriod({
          recordType: 'Steps',
          timeRangeFilter: intervalo(n),
          timeRangeSlicer: fatia,
        })
      : [],
    liberados.has('Distance')
      ? aggregateGroupByPeriod({
          recordType: 'Distance',
          timeRangeFilter: intervalo(n),
          timeRangeSlicer: fatia,
        })
      : [],
  ]);
  const metros = new Map(
    distancia.map((g) => [diaDoGrupo(g.startTime), g.result.DISTANCE?.inMeters ?? 0])
  );
  const achados = passos.map((g) => {
    const dia = diaDoGrupo(g.startTime);
    return { dia, passos: g.result.COUNT_TOTAL ?? 0, metros: metros.get(dia) ?? 0 };
  });
  // Dias com distância mas sem passos (raro) também entram
  for (const [dia, m] of metros) {
    if (!achados.some((a) => a.dia === dia)) achados.push({ dia, passos: 0, metros: m });
  }
  return preencher(n, achados, (dia) => ({ dia, passos: 0, metros: 0 }));
}

function arredondar(v: number | undefined): number | null {
  return v && Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}

export async function batimentosPorDia(
  n: number,
  liberados: Set<TipoDado>
): Promise<BatimentosDia[]> {
  const fatia = { period: 'DAYS' as const, length: 1 };
  const [batimentos, repouso] = await Promise.all([
    liberados.has('HeartRate')
      ? aggregateGroupByPeriod({
          recordType: 'HeartRate',
          timeRangeFilter: intervalo(n),
          timeRangeSlicer: fatia,
        })
      : [],
    liberados.has('RestingHeartRate')
      ? aggregateGroupByPeriod({
          recordType: 'RestingHeartRate',
          timeRangeFilter: intervalo(n),
          timeRangeSlicer: fatia,
        })
      : [],
  ]);
  const repousoPorDia = new Map(
    repouso.map((g) => [diaDoGrupo(g.startTime), arredondar(g.result.BPM_AVG)])
  );
  const achados: BatimentosDia[] = batimentos.map((g) => {
    const dia = diaDoGrupo(g.startTime);
    return {
      dia,
      media: arredondar(g.result.BPM_AVG),
      minimo: arredondar(g.result.BPM_MIN),
      maximo: arredondar(g.result.BPM_MAX),
      repouso: repousoPorDia.get(dia) ?? null,
    };
  });
  for (const [dia, r] of repousoPorDia) {
    if (!achados.some((a) => a.dia === dia)) {
      achados.push({ dia, media: null, minimo: null, maximo: null, repouso: r });
    }
  }
  return preencher(n, achados, (dia) => ({
    dia,
    media: null,
    minimo: null,
    maximo: null,
    repouso: null,
  }));
}

const ACORDADO: number[] = [SleepStageType.AWAKE, SleepStageType.OUT_OF_BED, 7 /* acordado na cama */];

function minutosEntre(a: Date, b: Date) {
  return Math.max(0, (b.getTime() - a.getTime()) / 60000);
}

/**
 * Noites de sono dos últimos `n` dias, uma por dia em que a pessoa acordou.
 * Cochilos no mesmo dia somam na mesma entrada. Se a pulseira mandou as fases do sono,
 * o tempo acordado no meio da noite é descontado.
 */
export async function sonoPorNoite(n: number, liberados: Set<TipoDado>): Promise<SonoNoite[]> {
  if (!liberados.has('SleepSession')) return [];
  // Começa 18h antes do primeiro dia para pegar quem dormiu na noite anterior
  const inicio = new Date(inicioDoDia(somarDias(new Date(), -(n - 1))).getTime() - 18 * 3600000);
  const filtro = {
    operator: 'between' as const,
    startTime: inicio.toISOString(),
    endTime: new Date().toISOString(),
  };

  const registros = [];
  let pagina: string | undefined;
  do {
    const r = await readRecords('SleepSession', {
      timeRangeFilter: filtro,
      pageToken: pagina,
      pageSize: 500,
    });
    registros.push(...r.records);
    pagina = r.pageToken || undefined;
  } while (pagina);

  const dias = new Set(ultimosDias(n));

  type Sessao = Omit<SonoNoite, 'dia'>;
  const porDia = new Map<string, Sessao[]>();
  for (const s of registros) {
    const ini = new Date(s.startTime);
    const fim = new Date(s.endTime);
    const dia = chaveDia(fim);
    if (!dias.has(dia)) continue;

    let leve = 0;
    let profundo = 0;
    let rem = 0;
    let acordado = 0;
    for (const e of s.stages ?? []) {
      const m = minutosEntre(new Date(e.startTime), new Date(e.endTime));
      if (e.stage === SleepStageType.LIGHT) leve += m;
      else if (e.stage === SleepStageType.DEEP) profundo += m;
      else if (e.stage === SleepStageType.REM) rem += m;
      else if (ACORDADO.includes(e.stage)) acordado += m;
    }
    const minutos = Math.max(0, minutosEntre(ini, fim) - acordado);
    const lista = porDia.get(dia) ?? [];
    lista.push({ inicio: ini, fim, minutos, leve, profundo, rem, acordado });
    porDia.set(dia, lista);
  }

  const noites: SonoNoite[] = [];
  for (const [dia, sessoes] of porDia) {
    // A mais longa é a noite: dela vêm o horário de deitar e de acordar e as fases.
    // Sessões que se sobrepõem a uma já contada (o mesmo sono gravado por dois apps) são
    // ignoradas; as que não se sobrepõem (cochilos) só somam no tempo dormido.
    sessoes.sort((x, y) => y.minutos - x.minutos);
    const [principal, ...resto] = sessoes;
    const contadas = [principal];
    const noite: SonoNoite = { dia, ...principal };
    for (const s of resto) {
      if (contadas.some((c) => s.inicio < c.fim && s.fim > c.inicio)) continue;
      contadas.push(s);
      noite.minutos += s.minutos;
    }
    noites.push(noite);
  }

  return noites.sort((a, b) => a.dia.localeCompare(b.dia));
}

/** Formata minutos como "7h 25min". */
export function formatarDuracao(minutos: number): string {
  const total = Math.round(minutos);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}
