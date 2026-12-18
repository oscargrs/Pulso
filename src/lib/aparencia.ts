import { Appearance } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

import { lerConfig, salvarConfig } from '@/db/config';

/** Modo de cor do app: segue o celular, ou fica sempre claro ou sempre escuro. */
export type Aparencia = 'automatico' | 'claro' | 'escuro';

const CHAVE = 'aparencia';

export async function lerAparencia(db: SQLiteDatabase): Promise<Aparencia> {
  const v = await lerConfig(db, CHAVE);
  return v === 'claro' || v === 'escuro' ? v : 'automatico';
}

/** Aplica na hora em todo o app (useColorScheme passa a devolver a escolha). */
export function aplicarAparencia(a: Aparencia) {
  Appearance.setColorScheme(a === 'claro' ? 'light' : a === 'escuro' ? 'dark' : 'unspecified');
}

export async function salvarAparencia(db: SQLiteDatabase, a: Aparencia) {
  await salvarConfig(db, CHAVE, a === 'automatico' ? null : a);
  aplicarAparencia(a);
}
