import type { SQLiteDatabase } from 'expo-sqlite';

import {
  chaveDia as paraChaveDia,
  deIsoLocal,
  inicioDoDia,
  paraIsoLocal,
  somarDias,
  ultimosDias,
} from '@/lib/datas';

export type RegistroAgua = { id: number; ml: number; data_hora: string };
export type Recipiente = { id: number; nome: string; ml: number; ordem: number };
export type TotalDia = { dia: string; ml: number };
/** diaSemana: 0 = domingo ... 6 = sábado. dias: quantos dias com registro entraram na média */
export type MediaDiaSemana = { diaSemana: number; media: number; dias: number };

// ---------- Registros ----------

export async function totalAguaDoDia(db: SQLiteDatabase, chaveDia: string): Promise<number> {
  const r = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(ml) AS total FROM agua_registros WHERE substr(data_hora, 1, 10) = ?',
    [chaveDia]
  );
  return r?.total ?? 0;
}

export async function adicionarAgua(db: SQLiteDatabase, ml: number, dataHora?: Date): Promise<void> {
  const valor = Math.round(ml);
  if (!(valor > 0)) return;
  await db.runAsync('INSERT INTO agua_registros (ml, data_hora) VALUES (?, ?)', [
    valor,
    paraIsoLocal(dataHora ?? new Date()),
  ]);
}

/** Registros de um dia, do mais recente para o mais antigo */
export async function registrosDoDia(db: SQLiteDatabase, dia: string): Promise<RegistroAgua[]> {
  return db.getAllAsync<RegistroAgua>(
    `SELECT id, ml, data_hora FROM agua_registros
     WHERE substr(data_hora, 1, 10) = ? ORDER BY data_hora DESC, id DESC`,
    [dia]
  );
}

export async function apagarRegistroAgua(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM agua_registros WHERE id = ?', [id]);
}

// ---------- Totais e médias ----------

/** Total por dia entre as chaves inicio e fim (inclusive), em ordem. Dias sem registro vêm com 0. */
export async function totaisPorDia(
  db: SQLiteDatabase,
  inicio: string,
  fim: string
): Promise<TotalDia[]> {
  const linhas = await db.getAllAsync<{ dia: string; ml: number }>(
    `SELECT substr(data_hora, 1, 10) AS dia, SUM(ml) AS ml FROM agua_registros
     WHERE substr(data_hora, 1, 10) BETWEEN ? AND ?
     GROUP BY dia ORDER BY dia`,
    [inicio, fim]
  );
  const mapa = new Map(linhas.map((l) => [l.dia, l.ml]));
  const fimData = deIsoLocal(fim);
  const resultado: TotalDia[] = [];
  for (let d = deIsoLocal(inicio); d <= fimData; d = somarDias(d, 1)) {
    const chave = paraChaveDia(d);
    resultado.push({ dia: chave, ml: mapa.get(chave) ?? 0 });
  }
  return resultado;
}

/** Totais dos últimos n dias, terminando hoje */
export async function totaisUltimosDias(db: SQLiteDatabase, n: number): Promise<TotalDia[]> {
  const dias = ultimosDias(n);
  return totaisPorDia(db, dias[0], dias[dias.length - 1]);
}

/**
 * Média por dia da semana nas últimas `semanas` semanas, sem contar hoje (dia em andamento).
 * Só entram dias com algum registro, para não puxar a média para baixo
 * nos dias anteriores ao início do uso do app.
 */
export async function mediaPorDiaDaSemana(
  db: SQLiteDatabase,
  semanas = 8
): Promise<MediaDiaSemana[]> {
  const ontem = somarDias(inicioDoDia(), -1);
  const inicio = paraChaveDia(somarDias(ontem, -(semanas * 7 - 1)));
  const linhas = await db.getAllAsync<{ dia: string; ml: number }>(
    `SELECT substr(data_hora, 1, 10) AS dia, SUM(ml) AS ml FROM agua_registros
     WHERE substr(data_hora, 1, 10) BETWEEN ? AND ?
     GROUP BY dia`,
    [inicio, paraChaveDia(ontem)]
  );
  const soma = Array<number>(7).fill(0);
  const conta = Array<number>(7).fill(0);
  for (const l of linhas) {
    const i = deIsoLocal(l.dia).getDay();
    soma[i] += l.ml;
    conta[i] += 1;
  }
  return soma.map((s, i) => ({
    diaSemana: i,
    media: conta[i] > 0 ? Math.round(s / conta[i]) : 0,
    dias: conta[i],
  }));
}

// ---------- Recipientes ----------

export async function listarRecipientes(db: SQLiteDatabase): Promise<Recipiente[]> {
  return db.getAllAsync<Recipiente>('SELECT id, nome, ml, ordem FROM recipientes ORDER BY ordem, ml, id');
}

export async function adicionarRecipiente(db: SQLiteDatabase, nome: string, ml: number): Promise<void> {
  const valor = Math.round(ml);
  const nomeLimpo = nome.trim();
  if (!nomeLimpo || !(valor > 0)) return;
  const r = await db.getFirstAsync<{ maior: number | null }>('SELECT MAX(ordem) AS maior FROM recipientes');
  await db.runAsync('INSERT INTO recipientes (nome, ml, ordem) VALUES (?, ?, ?)', [
    nomeLimpo,
    valor,
    (r?.maior ?? -1) + 1,
  ]);
}

export async function apagarRecipiente(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM recipientes WHERE id = ?', [id]);
}
