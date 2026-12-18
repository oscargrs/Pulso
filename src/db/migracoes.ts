import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Migrações em ordem. Cada posição é uma versão do banco (PRAGMA user_version).
 * Nunca altere uma migração que já foi publicada: adicione uma nova no fim da lista.
 */
const MIGRACOES: string[] = [
  // v1: base, água e peso
  `
  CREATE TABLE perfil (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    nome TEXT NOT NULL DEFAULT '',
    altura_cm REAL,
    data_nascimento TEXT,
    sexo TEXT CHECK (sexo IN ('M', 'F')),
    meta_agua_ml INTEGER NOT NULL DEFAULT 2000,
    meta_peso_kg REAL,
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  INSERT INTO perfil (id) VALUES (1);

  CREATE TABLE agua_registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ml INTEGER NOT NULL CHECK (ml > 0),
    data_hora TEXT NOT NULL
  );
  CREATE INDEX idx_agua_data_hora ON agua_registros (data_hora);

  CREATE TABLE recipientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    ml INTEGER NOT NULL CHECK (ml > 0),
    ordem INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO recipientes (nome, ml, ordem) VALUES
    ('Copo', 200, 0),
    ('Copo grande', 300, 1),
    ('Garrafinha', 500, 2);

  CREATE TABLE pesagens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kg REAL NOT NULL CHECK (kg > 0),
    data_hora TEXT NOT NULL
  );
  CREATE INDEX idx_pesagens_data_hora ON pesagens (data_hora);

  CREATE TABLE lembretes (
    tipo TEXT PRIMARY KEY,
    ativo INTEGER NOT NULL DEFAULT 0,
    config TEXT NOT NULL DEFAULT '{}'
  );
  `,
];

export async function migrar(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const linha = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let versao = linha?.user_version ?? 0;

  while (versao < MIGRACOES.length) {
    const sql = MIGRACOES[versao];
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(sql);
      await tx.execAsync(`PRAGMA user_version = ${versao + 1}`);
    });
    versao++;
  }
}
