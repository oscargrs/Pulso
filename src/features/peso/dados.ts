import type { SQLiteDatabase } from 'expo-sqlite';

import { chaveDia, deIsoLocal, inicioDoDia, paraIsoLocal, somarDias } from '@/lib/datas';

export type Pesagem = { id: number; kg: number; data_hora: string };

/** Primeira pesagem de um dia (a da manhã), usada na evolução */
export type PontoDiario = { dia: string; kg: number; data_hora: string };

export type PontoMedia = { dia: string; kg: number };

export type VariacaoDiaSemana = {
  /** 0 = domingo ... 6 = sábado */
  diaSemana: number;
  /** variação média em kg em relação ao dia anterior; null sem amostras */
  media: number | null;
  amostras: number;
};

export const PESO_MINIMO = 20;
export const PESO_MAXIMO = 400;

// ---------- leitura básica ----------

export async function ultimaPesagem(db: SQLiteDatabase): Promise<Pesagem | null> {
  return db.getFirstAsync<Pesagem>(
    'SELECT id, kg, data_hora FROM pesagens ORDER BY data_hora DESC, id DESC LIMIT 1'
  );
}

export async function primeiraPesagem(db: SQLiteDatabase): Promise<Pesagem | null> {
  return db.getFirstAsync<Pesagem>(
    'SELECT id, kg, data_hora FROM pesagens ORDER BY data_hora ASC, id ASC LIMIT 1'
  );
}

/** Pesagens de um dia ("2026-12-18"), da mais antiga para a mais recente */
export async function pesagensDoDia(
  db: SQLiteDatabase,
  dia: string = chaveDia()
): Promise<Pesagem[]> {
  return db.getAllAsync<Pesagem>(
    `SELECT id, kg, data_hora FROM pesagens
     WHERE data_hora >= ? AND data_hora < ?
     ORDER BY data_hora ASC, id ASC`,
    [`${dia}T00:00:00`, `${dia}T99`]
  );
}

// ---------- escrita ----------

export async function adicionarPesagem(
  db: SQLiteDatabase,
  kg: number,
  dataHora: string = paraIsoLocal()
): Promise<number> {
  if (!Number.isFinite(kg) || kg < PESO_MINIMO || kg > PESO_MAXIMO) {
    throw new Error(`Peso fora do intervalo (${PESO_MINIMO} a ${PESO_MAXIMO} kg)`);
  }
  const r = await db.runAsync('INSERT INTO pesagens (kg, data_hora) VALUES (?, ?)', [
    Math.round(kg * 100) / 100,
    dataHora,
  ]);
  return r.lastInsertRowId;
}

export async function apagarPesagem(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM pesagens WHERE id = ?', [id]);
}

// ---------- séries ----------

/**
 * Primeira pesagem de cada dia, em ordem cronológica.
 * inicio e fim são chaves de dia ("2026-12-01"), inclusivas; omitidas = sem limite.
 */
export async function serieDiaria(
  db: SQLiteDatabase,
  inicio?: string,
  fim?: string
): Promise<PontoDiario[]> {
  const linhas = await db.getAllAsync<{ kg: number; data_hora: string }>(
    `SELECT kg, data_hora FROM pesagens
     WHERE data_hora >= ? AND data_hora < ?
     ORDER BY data_hora ASC, id ASC`,
    [inicio ? `${inicio}T00:00:00` : '', fim ? `${fim}T99` : '9999']
  );
  const serie: PontoDiario[] = [];
  for (const l of linhas) {
    const dia = l.data_hora.slice(0, 10);
    if (serie.length === 0 || serie[serie.length - 1].dia !== dia) {
      serie.push({ dia, kg: l.kg, data_hora: l.data_hora });
    }
  }
  return serie;
}

/**
 * Média móvel de 7 dias de calendário: para cada dia da série, a média das
 * pesagens da manhã daquele dia e dos 6 dias anteriores que tiverem dado.
 */
export function mediaMovel7(serie: PontoDiario[]): PontoMedia[] {
  const tempos = serie.map((p) => deIsoLocal(p.dia).getTime());
  const resultado: PontoMedia[] = [];
  let inicio = 0;
  let soma = 0;
  for (let i = 0; i < serie.length; i++) {
    soma += serie[i].kg;
    const limite = somarDias(deIsoLocal(serie[i].dia), -6).getTime();
    while (tempos[inicio] < limite) {
      soma -= serie[inicio].kg;
      inicio++;
    }
    resultado.push({ dia: serie[i].dia, kg: soma / (i - inicio + 1) });
  }
  return resultado;
}

function media(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

/**
 * Média das pesagens da manhã dos últimos 7 dias menos a dos 7 dias anteriores.
 * null se algum dos dois períodos não tiver dado.
 */
export async function tendenciaSemanal(db: SQLiteDatabase): Promise<number | null> {
  const hoje = inicioDoDia();
  const serie = await serieDiaria(db, chaveDia(somarDias(hoje, -13)), chaveDia(hoje));
  const corte = chaveDia(somarDias(hoje, -6));
  const recentes = media(serie.filter((p) => p.dia >= corte).map((p) => p.kg));
  const anteriores = media(serie.filter((p) => p.dia < corte).map((p) => p.kg));
  if (recentes === null || anteriores === null) return null;
  return recentes - anteriores;
}

/**
 * Dias seguidos com pelo menos uma pesagem, terminando hoje.
 * Se hoje ainda não teve pesagem, conta até ontem (a sequência não "quebra" de manhã cedo).
 */
export async function sequenciaDias(db: SQLiteDatabase): Promise<number> {
  const linhas = await db.getAllAsync<{ dia: string }>(
    `SELECT DISTINCT substr(data_hora, 1, 10) AS dia FROM pesagens
     WHERE data_hora < ? ORDER BY dia DESC`,
    [`${chaveDia()}T99`]
  );
  const dias = new Set(linhas.map((l) => l.dia));
  let cursor = inicioDoDia();
  if (!dias.has(chaveDia(cursor))) cursor = somarDias(cursor, -1);
  let total = 0;
  while (dias.has(chaveDia(cursor))) {
    total++;
    cursor = somarDias(cursor, -1);
  }
  return total;
}

/**
 * Variação média por dia da semana: diferença entre a pesagem da manhã de um dia
 * e a do dia anterior (só quando os dois dias têm pesagem), agrupada pelo dia da semana.
 * Positivo = costuma ganhar peso naquele dia.
 */
export function variacaoPorDiaSemana(serie: PontoDiario[]): VariacaoDiaSemana[] {
  const porDia = new Map(serie.map((p) => [p.dia, p.kg]));
  const grupos: number[][] = Array.from({ length: 7 }, () => []);
  for (const p of serie) {
    const data = deIsoLocal(p.dia);
    const anterior = porDia.get(chaveDia(somarDias(data, -1)));
    if (anterior !== undefined) grupos[data.getDay()].push(p.kg - anterior);
  }
  return grupos.map((g, diaSemana) => ({ diaSemana, media: media(g), amostras: g.length }));
}
