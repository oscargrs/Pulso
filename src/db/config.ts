import type { SQLiteDatabase } from 'expo-sqlite';

/** Configurações simples em chave/valor (texto). Segredos NÃO vão aqui: use expo-secure-store. */
export async function lerConfig(db: SQLiteDatabase, chave: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM config WHERE chave = ?', [chave]);
  return r?.valor ?? null;
}

export async function salvarConfig(db: SQLiteDatabase, chave: string, valor: string | null) {
  if (valor === null || valor === '') {
    await db.runAsync('DELETE FROM config WHERE chave = ?', [chave]);
    return;
  }
  await db.runAsync(
    `INSERT INTO config (chave, valor) VALUES (?, ?)
     ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`,
    [chave, valor]
  );
}
