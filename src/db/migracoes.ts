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

  // v2: alimentação
  `
  ALTER TABLE perfil ADD COLUMN meta_kcal INTEGER;

  CREATE TABLE config (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  );

  CREATE TABLE refeicoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL CHECK (tipo IN ('cafe', 'almoco', 'lanche', 'jantar', 'outro')),
    data_hora TEXT NOT NULL,
    descricao TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL DEFAULT 'manual' CHECK (origem IN ('ia', 'manual', 'frequente'))
  );
  CREATE INDEX idx_refeicoes_data_hora ON refeicoes (data_hora);

  CREATE TABLE refeicao_itens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    refeicao_id INTEGER NOT NULL REFERENCES refeicoes (id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    quantidade TEXT NOT NULL DEFAULT '',
    kcal REAL NOT NULL DEFAULT 0,
    proteina_g REAL NOT NULL DEFAULT 0,
    carbo_g REAL NOT NULL DEFAULT 0,
    gordura_g REAL NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_refeicao_itens_refeicao ON refeicao_itens (refeicao_id);

  CREATE TABLE comidas_frequentes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    quantidade TEXT NOT NULL DEFAULT '',
    kcal REAL NOT NULL DEFAULT 0,
    proteina_g REAL NOT NULL DEFAULT 0,
    carbo_g REAL NOT NULL DEFAULT 0,
    gordura_g REAL NOT NULL DEFAULT 0,
    usos INTEGER NOT NULL DEFAULT 0,
    ultimo_uso TEXT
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
