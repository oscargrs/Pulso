import type { SQLiteDatabase } from 'expo-sqlite';

import { lerLembrete, salvarLembrete } from '@/db/lembretes';
import { agendarDiaria, cancelarPorPrefixo, garantirPermissao } from '@/lib/notificacoes';

export type ConfigLembreteAgua = {
  /** hora de início, 0–23 */
  inicio: number;
  /** hora de fim, 0–23 (inclusive) */
  fim: number;
  /** intervalo em horas: 1, 2 ou 3 */
  intervalo: number;
};

export const CONFIG_PADRAO_AGUA: ConfigLembreteAgua = { inicio: 8, fim: 22, intervalo: 2 };

const PREFIXO = 'agua-';

export function lerLembreteAgua(db: SQLiteDatabase) {
  return lerLembrete<ConfigLembreteAgua>(db, 'agua', CONFIG_PADRAO_AGUA);
}

/** Horários (horas cheias) em que os lembretes tocam */
export function horariosDoLembrete(c: ConfigLembreteAgua): number[] {
  const horas: number[] = [];
  const passo = Math.max(1, Math.round(c.intervalo));
  for (let h = c.inicio; h <= c.fim && h <= 23; h += passo) horas.push(h);
  return horas;
}

/**
 * Salva a configuração e reagenda as notificações.
 * Devolve false se o lembrete devia ficar ligado mas a permissão foi negada (fica salvo como desligado).
 */
export async function aplicarLembreteAgua(
  db: SQLiteDatabase,
  ativo: boolean,
  config: ConfigLembreteAgua
): Promise<boolean> {
  await cancelarPorPrefixo(PREFIXO);
  if (!ativo) {
    await salvarLembrete(db, 'agua', false, config);
    return true;
  }
  const permitido = await garantirPermissao();
  if (!permitido) {
    await salvarLembrete(db, 'agua', false, config);
    return false;
  }
  for (const h of horariosDoLembrete(config)) {
    await agendarDiaria(
      `${PREFIXO}${String(h).padStart(2, '0')}`,
      h,
      0,
      'Hora de beber água 💧',
      'Um copo agora ajuda a chegar na meta do dia.'
    );
  }
  await salvarLembrete(db, 'agua', true, config);
  return true;
}
