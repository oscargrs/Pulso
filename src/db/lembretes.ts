import type { SQLiteDatabase } from 'expo-sqlite';

/** Configuração de lembrete por tipo ('agua', 'peso', ...). config é JSON livre de cada módulo. */
export async function lerLembrete<T>(
  db: SQLiteDatabase,
  tipo: string,
  padrao: T
): Promise<{ ativo: boolean; config: T }> {
  const l = await db.getFirstAsync<{ ativo: number; config: string }>(
    'SELECT ativo, config FROM lembretes WHERE tipo = ?',
    [tipo]
  );
  if (!l) return { ativo: false, config: padrao };
  return { ativo: l.ativo === 1, config: { ...padrao, ...JSON.parse(l.config) } };
}

export async function salvarLembrete<T>(db: SQLiteDatabase, tipo: string, ativo: boolean, config: T) {
  await db.runAsync(
    `INSERT INTO lembretes (tipo, ativo, config) VALUES (?, ?, ?)
     ON CONFLICT(tipo) DO UPDATE SET ativo = excluded.ativo, config = excluded.config`,
    [tipo, ativo ? 1 : 0, JSON.stringify(config)]
  );
}
