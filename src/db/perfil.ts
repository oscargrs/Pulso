import type { SQLiteDatabase } from 'expo-sqlite';

export type Perfil = {
  nome: string;
  altura_cm: number | null;
  data_nascimento: string | null;
  sexo: 'M' | 'F' | null;
  meta_agua_ml: number;
  meta_peso_kg: number | null;
  meta_kcal: number | null;
};

export async function buscarPerfil(db: SQLiteDatabase): Promise<Perfil> {
  const p = await db.getFirstAsync<Perfil>(
    'SELECT nome, altura_cm, data_nascimento, sexo, meta_agua_ml, meta_peso_kg, meta_kcal FROM perfil WHERE id = 1'
  );
  if (!p) throw new Error('Perfil não encontrado');
  return p;
}

export async function salvarPerfil(db: SQLiteDatabase, dados: Partial<Perfil>) {
  const campos = Object.keys(dados) as (keyof Perfil)[];
  if (campos.length === 0) return;
  const sets = campos.map((c) => `${c} = ?`).join(', ');
  const valores = campos.map((c) => dados[c] ?? null);
  await db.runAsync(`UPDATE perfil SET ${sets} WHERE id = 1`, valores);
}
