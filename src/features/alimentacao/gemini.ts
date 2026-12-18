import type { SQLiteDatabase } from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';

import { lerConfig, salvarConfig } from '@/db/config';

/**
 * Cliente mínimo da API do Gemini (REST, sem SDK).
 * A chave fica no armazenamento seguro do Android (fora do banco e fora do backup).
 */

const CHAVE_SEGURA = 'gemini_api_key';
const CONFIG_MODELO = 'gemini_modelo';
/** Apelido que sempre aponta para o Flash mais recente. Pode ser trocado em Ajustes. */
export const MODELO_PADRAO = 'gemini-flash-latest';
const URL_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TEMPO_LIMITE_MS = 30000;

export async function lerChaveGemini(): Promise<string | null> {
  return SecureStore.getItemAsync(CHAVE_SEGURA);
}

export async function salvarChaveGemini(chave: string | null) {
  const limpa = chave?.trim();
  if (!limpa) await SecureStore.deleteItemAsync(CHAVE_SEGURA);
  else await SecureStore.setItemAsync(CHAVE_SEGURA, limpa);
}

export async function lerModeloGemini(db: SQLiteDatabase): Promise<string> {
  return (await lerConfig(db, CONFIG_MODELO)) ?? MODELO_PADRAO;
}

export async function salvarModeloGemini(db: SQLiteDatabase, modelo: string) {
  const m = modelo.trim();
  await salvarConfig(db, CONFIG_MODELO, m && m !== MODELO_PADRAO ? m : null);
}

export type ItemEstimado = {
  nome: string;
  quantidade: string;
  kcal: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
};

export type Estimativa = {
  itens: ItemEstimado[];
  confianca: 'alta' | 'media' | 'baixa';
  observacao: string;
};

export class ErroGemini extends Error {}

const ESQUEMA = {
  type: 'object',
  properties: {
    itens: {
      type: 'array',
      description: 'Um item por alimento ou bebida mencionado.',
      items: {
        type: 'object',
        properties: {
          nome: { type: 'string', description: 'Nome curto do alimento em português, ex.: "Arroz branco"' },
          quantidade: {
            type: 'string',
            description: 'Quantidade assumida em medida caseira e gramas/ml, ex.: "4 colheres de sopa (100 g)"',
          },
          kcal: { type: 'number' },
          proteina_g: { type: 'number' },
          carbo_g: { type: 'number' },
          gordura_g: { type: 'number' },
        },
        required: ['nome', 'quantidade', 'kcal', 'proteina_g', 'carbo_g', 'gordura_g'],
      },
    },
    confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] },
    observacao: {
      type: 'string',
      description: 'Uma frase curta sobre o que foi assumido, ou vazio.',
    },
  },
  required: ['itens', 'confianca', 'observacao'],
};

const INSTRUCOES = `Você estima calorias e macronutrientes de refeições descritas por brasileiros.
- Responda só com o JSON pedido.
- Use porções típicas do Brasil quando a quantidade não for dita (ex.: 1 pão francês = 50 g; 1 concha de feijão = 140 g; 1 escumadeira de arroz = 90 g; café com leite = 200 ml).
- Baseie-se em tabelas como a TACO (UNICAMP) e em rótulos comuns no Brasil.
- Separe cada alimento num item. Bebidas com calorias também contam.
- Arredonde kcal para inteiro e macros para 1 casa decimal.
- Se o texto não descrever comida, devolva itens vazio e explique em observacao.`;

function mensagemDeErro(status: number, corpo: string): string {
  if (status === 400 && /API key/i.test(corpo)) return 'A chave do Gemini é inválida. Confira em Ajustes.';
  if (status === 400) return 'O Gemini não entendeu o pedido. Tente descrever de outro jeito.';
  if (status === 401 || status === 403) return 'A chave do Gemini não tem permissão. Confira em Ajustes.';
  if (status === 404) return 'Modelo do Gemini não encontrado. Confira o nome do modelo em Ajustes.';
  if (status === 429) return 'Limite gratuito do Gemini atingido por agora. Tente de novo mais tarde.';
  if (status >= 500) return 'O Gemini está fora do ar no momento. Tente de novo em instantes.';
  return `Erro do Gemini (${status}).`;
}

async function chamar(chave: string, modelo: string, corpo: object): Promise<unknown> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resp: Response;
  try {
    resp = await fetch(`${URL_BASE}/${encodeURIComponent(modelo)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ErroGemini('O Gemini demorou demais. Tente de novo.');
    throw new ErroGemini('Sem conexão com a internet.');
  } finally {
    clearTimeout(timer);
  }
  const texto = await resp.text();
  if (!resp.ok) throw new ErroGemini(mensagemDeErro(resp.status, texto));
  return JSON.parse(texto);
}

function textoDaResposta(json: unknown): string {
  const r = json as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const partes = r.candidates?.[0]?.content?.parts ?? [];
  return partes.map((p) => p.text ?? '').join('');
}

const num = (v: unknown, casas: number) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  const f = 10 ** casas;
  return Math.round(n * f) / f;
};

/** Pede ao Gemini a estimativa de uma refeição descrita em texto livre. */
export async function estimarRefeicao(db: SQLiteDatabase, descricao: string): Promise<Estimativa> {
  const chave = await lerChaveGemini();
  if (!chave) throw new ErroGemini('Cadastre sua chave do Gemini em Ajustes para usar a estimativa.');
  const modelo = await lerModeloGemini(db);

  const json = await chamar(chave, modelo, {
    systemInstruction: { parts: [{ text: INSTRUCOES }] },
    contents: [{ role: 'user', parts: [{ text: descricao.trim() }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseJsonSchema: ESQUEMA,
    },
  });

  let dados: Partial<Estimativa>;
  try {
    dados = JSON.parse(textoDaResposta(json));
  } catch {
    throw new ErroGemini('A resposta do Gemini veio num formato inesperado. Tente de novo.');
  }

  const itens = (Array.isArray(dados.itens) ? dados.itens : [])
    .filter((i) => i && typeof i.nome === 'string' && i.nome.trim())
    .map((i) => ({
      nome: i.nome.trim(),
      quantidade: String(i.quantidade ?? '').trim(),
      kcal: num(i.kcal, 0),
      proteina_g: num(i.proteina_g, 1),
      carbo_g: num(i.carbo_g, 1),
      gordura_g: num(i.gordura_g, 1),
    }));

  const confianca = dados.confianca === 'alta' || dados.confianca === 'baixa' ? dados.confianca : 'media';
  return { itens, confianca, observacao: String(dados.observacao ?? '').trim() };
}

/** Faz uma chamada mínima para validar chave e modelo. Lança ErroGemini se falhar. */
export async function testarGemini(chave: string, modelo: string): Promise<void> {
  await chamar(chave.trim(), modelo.trim() || MODELO_PADRAO, {
    contents: [{ role: 'user', parts: [{ text: 'Responda apenas: ok' }] }],
    generationConfig: { maxOutputTokens: 5 },
  });
}
