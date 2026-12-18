import type { SQLiteDatabase } from 'expo-sqlite';

import { lerConfig, salvarConfig } from '@/db/config';

/** Meta de passos usada quando a pessoa não definiu outra. */
export const META_PASSOS_PADRAO = 8000;

export async function lerMetaPassos(db: SQLiteDatabase): Promise<number> {
  const v = Number(await lerConfig(db, 'meta_passos'));
  return Number.isFinite(v) && v > 0 ? v : META_PASSOS_PADRAO;
}

/** `null` volta para o padrão. */
export async function salvarMetaPassos(db: SQLiteDatabase, passos: number | null) {
  await salvarConfig(db, 'meta_passos', passos ? String(Math.round(passos)) : null);
}

/** Minutos de exercício por semana. 150 é a recomendação da OMS para adultos. */
export const META_EXERCICIO_PADRAO = 150;

export async function lerMetaExercicioSemana(db: SQLiteDatabase): Promise<number> {
  const v = Number(await lerConfig(db, 'meta_exercicio_semana'));
  return Number.isFinite(v) && v > 0 ? v : META_EXERCICIO_PADRAO;
}

/** `null` volta para o padrão. */
export async function salvarMetaExercicioSemana(db: SQLiteDatabase, minutos: number | null) {
  await salvarConfig(db, 'meta_exercicio_semana', minutos ? String(Math.round(minutos)) : null);
}
