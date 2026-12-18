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
