import type { SQLiteDatabase } from 'expo-sqlite';

import { buscarPerfil } from '@/db/perfil';
import { deIsoLocal, paraIsoLocal, somarDias, ultimosDias, chaveDia as paraChaveDia } from '@/lib/datas';

// ---------- Tipos ----------

export type TipoRefeicao = 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'outro';
export type OrigemRefeicao = 'ia' | 'manual' | 'frequente';

export const TIPOS_REFEICAO: { valor: TipoRefeicao; rotulo: string }[] = [
  { valor: 'cafe', rotulo: 'Café da manhã' },
  { valor: 'almoco', rotulo: 'Almoço' },
  { valor: 'lanche', rotulo: 'Lanche' },
  { valor: 'jantar', rotulo: 'Jantar' },
  { valor: 'outro', rotulo: 'Outro' },
];

export const rotuloTipo = (t: TipoRefeicao) => TIPOS_REFEICAO.find((x) => x.valor === t)?.rotulo ?? t;

export type Macros = { kcal: number; proteina_g: number; carbo_g: number; gordura_g: number };

export type ItemNovo = Macros & { nome: string; quantidade: string };
export type Item = ItemNovo & { id: number; refeicao_id: number };

export type Refeicao = {
  id: number;
  tipo: TipoRefeicao;
  data_hora: string;
  descricao: string;
  origem: OrigemRefeicao;
  itens: Item[];
  total: Macros;
};

export type Frequente = ItemNovo & { id: number; usos: number; ultimo_uso: string | null };

export type TotalDiaAlimentacao = Macros & { dia: string };

export const MACROS_ZERO: Macros = { kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 };

export function somarMacros(lista: Macros[]): Macros {
  return lista.reduce(
    (s, m) => ({
      kcal: s.kcal + m.kcal,
      proteina_g: s.proteina_g + m.proteina_g,
      carbo_g: s.carbo_g + m.carbo_g,
      gordura_g: s.gordura_g + m.gordura_g,
    }),
    MACROS_ZERO
  );
}

/** Tipo de refeição sugerido pelo horário */
export function tipoPorHorario(d: Date = new Date()): TipoRefeicao {
  const h = d.getHours();
  if (h >= 5 && h < 10) return 'cafe';
  if (h >= 11 && h < 15) return 'almoco';
  if (h >= 18 && h < 22) return 'jantar';
  return 'lanche';
}

// ---------- Refeições ----------

export async function criarRefeicao(
  db: SQLiteDatabase,
  dados: {
    tipo: TipoRefeicao;
    descricao: string;
    origem: OrigemRefeicao;
    itens: ItemNovo[];
    dataHora?: Date;
  }
): Promise<number> {
  let id = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const r = await tx.runAsync(
      'INSERT INTO refeicoes (tipo, data_hora, descricao, origem) VALUES (?, ?, ?, ?)',
      [dados.tipo, paraIsoLocal(dados.dataHora ?? new Date()), dados.descricao.trim(), dados.origem]
    );
    id = r.lastInsertRowId;
    for (const i of dados.itens) {
      await tx.runAsync(
        `INSERT INTO refeicao_itens (refeicao_id, nome, quantidade, kcal, proteina_g, carbo_g, gordura_g)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, i.nome.trim(), i.quantidade.trim(), i.kcal, i.proteina_g, i.carbo_g, i.gordura_g]
      );
    }
  });
  return id;
}

export async function apagarRefeicao(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM refeicao_itens WHERE refeicao_id = ?', [id]);
  await db.runAsync('DELETE FROM refeicoes WHERE id = ?', [id]);
}

export async function atualizarItem(db: SQLiteDatabase, id: number, item: ItemNovo) {
  await db.runAsync(
    `UPDATE refeicao_itens SET nome = ?, quantidade = ?, kcal = ?, proteina_g = ?, carbo_g = ?, gordura_g = ?
     WHERE id = ?`,
    [item.nome.trim(), item.quantidade.trim(), item.kcal, item.proteina_g, item.carbo_g, item.gordura_g, id]
  );
}

/** Apaga o item; se a refeição ficar vazia, apaga a refeição também. */
export async function apagarItem(db: SQLiteDatabase, id: number) {
  const r = await db.getFirstAsync<{ refeicao_id: number }>(
    'SELECT refeicao_id FROM refeicao_itens WHERE id = ?',
    [id]
  );
  await db.runAsync('DELETE FROM refeicao_itens WHERE id = ?', [id]);
  if (r) {
    const resto = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM refeicao_itens WHERE refeicao_id = ?',
      [r.refeicao_id]
    );
    if (!resto?.n) await db.runAsync('DELETE FROM refeicoes WHERE id = ?', [r.refeicao_id]);
  }
}

/** Refeições do dia (chave "AAAA-MM-DD"), em ordem de horário, com itens e totais. */
export async function refeicoesDoDia(db: SQLiteDatabase, dia: string): Promise<Refeicao[]> {
  const refeicoes = await db.getAllAsync<Omit<Refeicao, 'itens' | 'total'>>(
    `SELECT id, tipo, data_hora, descricao, origem FROM refeicoes
     WHERE substr(data_hora, 1, 10) = ? ORDER BY data_hora, id`,
    [dia]
  );
  if (refeicoes.length === 0) return [];
  const itens = await db.getAllAsync<Item>(
    `SELECT i.id, i.refeicao_id, i.nome, i.quantidade, i.kcal, i.proteina_g, i.carbo_g, i.gordura_g
     FROM refeicao_itens i JOIN refeicoes r ON r.id = i.refeicao_id
     WHERE substr(r.data_hora, 1, 10) = ? ORDER BY i.id`,
    [dia]
  );
  return refeicoes.map((r) => {
    const meus = itens.filter((i) => i.refeicao_id === r.id);
    return { ...r, itens: meus, total: somarMacros(meus) };
  });
}

// ---------- Totais ----------

export async function totaisDoDia(db: SQLiteDatabase, dia: string): Promise<Macros> {
  const r = await db.getFirstAsync<Macros>(
    `SELECT COALESCE(SUM(i.kcal), 0) AS kcal, COALESCE(SUM(i.proteina_g), 0) AS proteina_g,
            COALESCE(SUM(i.carbo_g), 0) AS carbo_g, COALESCE(SUM(i.gordura_g), 0) AS gordura_g
     FROM refeicao_itens i JOIN refeicoes r ON r.id = i.refeicao_id
     WHERE substr(r.data_hora, 1, 10) = ?`,
    [dia]
  );
  return r ?? MACROS_ZERO;
}

/** Totais por dia entre inicio e fim (inclusive). Dias sem registro vêm zerados. */
export async function totaisPorDia(
  db: SQLiteDatabase,
  inicio: string,
  fim: string
): Promise<TotalDiaAlimentacao[]> {
  const linhas = await db.getAllAsync<TotalDiaAlimentacao>(
    `SELECT substr(r.data_hora, 1, 10) AS dia, SUM(i.kcal) AS kcal, SUM(i.proteina_g) AS proteina_g,
            SUM(i.carbo_g) AS carbo_g, SUM(i.gordura_g) AS gordura_g
     FROM refeicao_itens i JOIN refeicoes r ON r.id = i.refeicao_id
     WHERE substr(r.data_hora, 1, 10) BETWEEN ? AND ?
     GROUP BY dia ORDER BY dia`,
    [inicio, fim]
  );
  const mapa = new Map(linhas.map((l) => [l.dia, l]));
  const fimData = deIsoLocal(fim);
  const resultado: TotalDiaAlimentacao[] = [];
  for (let d = deIsoLocal(inicio); d <= fimData; d = somarDias(d, 1)) {
    const chave = paraChaveDia(d);
    resultado.push(mapa.get(chave) ?? { dia: chave, ...MACROS_ZERO });
  }
  return resultado;
}

export async function totaisUltimosDias(db: SQLiteDatabase, n: number): Promise<TotalDiaAlimentacao[]> {
  const dias = ultimosDias(n);
  return totaisPorDia(db, dias[0], dias[dias.length - 1]);
}

/** kcal por tipo de refeição no período (para ver onde se come mais). */
export async function kcalPorTipo(
  db: SQLiteDatabase,
  inicio: string,
  fim: string
): Promise<{ tipo: TipoRefeicao; kcal: number; dias: number }[]> {
  return db.getAllAsync(
    `SELECT r.tipo AS tipo, SUM(i.kcal) AS kcal, COUNT(DISTINCT substr(r.data_hora, 1, 10)) AS dias
     FROM refeicao_itens i JOIN refeicoes r ON r.id = i.refeicao_id
     WHERE substr(r.data_hora, 1, 10) BETWEEN ? AND ?
     GROUP BY r.tipo`,
    [inicio, fim]
  );
}

// ---------- Meta de calorias ----------

/**
 * Gasto diário estimado (Mifflin-St Jeor × 1,4, atividade leve).
 * Precisa de altura, nascimento, sexo e de pelo menos uma pesagem; senão null.
 */
export async function gastoEstimado(db: SQLiteDatabase): Promise<number | null> {
  const p = await buscarPerfil(db);
  const peso = await db.getFirstAsync<{ kg: number }>(
    'SELECT kg FROM pesagens ORDER BY data_hora DESC LIMIT 1'
  );
  if (!p.altura_cm || !p.data_nascimento || !p.sexo || !peso) return null;
  const nasc = deIsoLocal(p.data_nascimento);
  const hoje = new Date();
  let idade = hoje.getFullYear() - nasc.getFullYear();
  if (hoje < new Date(hoje.getFullYear(), nasc.getMonth(), nasc.getDate())) idade--;
  const basal = 10 * peso.kg + 6.25 * p.altura_cm - 5 * idade + (p.sexo === 'M' ? 5 : -161);
  return Math.round((basal * 1.4) / 10) * 10;
}

/** Meta do dia: a definida em Ajustes, ou o gasto estimado, ou null. */
export async function metaKcal(db: SQLiteDatabase): Promise<{ kcal: number; estimada: boolean } | null> {
  const p = await buscarPerfil(db);
  if (p.meta_kcal) return { kcal: p.meta_kcal, estimada: false };
  const g = await gastoEstimado(db);
  return g ? { kcal: g, estimada: true } : null;
}

// ---------- Comidas frequentes ----------

export async function listarFrequentes(db: SQLiteDatabase, limite = 20): Promise<Frequente[]> {
  return db.getAllAsync<Frequente>(
    `SELECT id, nome, quantidade, kcal, proteina_g, carbo_g, gordura_g, usos, ultimo_uso
     FROM comidas_frequentes ORDER BY usos DESC, ultimo_uso DESC, nome LIMIT ?`,
    [limite]
  );
}

/** Salva como frequente (se já existir um com mesmo nome e quantidade, atualiza os valores). */
export async function salvarFrequente(db: SQLiteDatabase, item: ItemNovo): Promise<void> {
  const existente = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM comidas_frequentes WHERE lower(nome) = lower(?) AND lower(quantidade) = lower(?)',
    [item.nome.trim(), item.quantidade.trim()]
  );
  if (existente) {
    await db.runAsync(
      'UPDATE comidas_frequentes SET kcal = ?, proteina_g = ?, carbo_g = ?, gordura_g = ? WHERE id = ?',
      [item.kcal, item.proteina_g, item.carbo_g, item.gordura_g, existente.id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO comidas_frequentes (nome, quantidade, kcal, proteina_g, carbo_g, gordura_g)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [item.nome.trim(), item.quantidade.trim(), item.kcal, item.proteina_g, item.carbo_g, item.gordura_g]
    );
  }
}

export async function apagarFrequente(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM comidas_frequentes WHERE id = ?', [id]);
}

/** Registra uma refeição a partir de frequentes (sem IA) e conta o uso. */
export async function registrarFrequentes(
  db: SQLiteDatabase,
  tipo: TipoRefeicao,
  frequentes: Frequente[]
): Promise<number> {
  const id = await criarRefeicao(db, {
    tipo,
    descricao: frequentes.map((f) => f.nome).join(', '),
    origem: 'frequente',
    itens: frequentes.map(({ nome, quantidade, kcal, proteina_g, carbo_g, gordura_g }) => ({
      nome,
      quantidade,
      kcal,
      proteina_g,
      carbo_g,
      gordura_g,
    })),
  });
  const agora = paraIsoLocal();
  for (const f of frequentes) {
    await db.runAsync('UPDATE comidas_frequentes SET usos = usos + 1, ultimo_uso = ? WHERE id = ?', [
      agora,
      f.id,
    ]);
  }
  return id;
}
