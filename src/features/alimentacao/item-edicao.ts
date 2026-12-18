import { lerNumero } from '@/lib/numeros';

import { somarMacros, type ItemNovo, type Macros } from './dados';

/** Item em edição: números como texto para aceitar vírgula enquanto a pessoa digita. */
export type ItemEdicao = {
  chave: string;
  nome: string;
  quantidade: string;
  kcal: string;
  proteina_g: string;
  carbo_g: string;
  gordura_g: string;
  frequente: boolean;
};

let sequencia = 0;
const novaChave = () => `item-${Date.now()}-${sequencia++}`;

const paraTexto = (n: number) => String(n).replace('.', ',');

export function itemVazio(): ItemEdicao {
  return {
    chave: novaChave(),
    nome: '',
    quantidade: '',
    kcal: '',
    proteina_g: '',
    carbo_g: '',
    gordura_g: '',
    frequente: false,
  };
}

export function paraEdicao(item: ItemNovo): ItemEdicao {
  return {
    chave: novaChave(),
    nome: item.nome,
    quantidade: item.quantidade,
    kcal: paraTexto(item.kcal),
    proteina_g: paraTexto(item.proteina_g),
    carbo_g: paraTexto(item.carbo_g),
    gordura_g: paraTexto(item.gordura_g),
    frequente: false,
  };
}

/** Campo vazio conta como 0; texto inválido vira null. */
function lerOuZero(texto: string): number | null {
  if (texto.trim() === '') return 0;
  return lerNumero(texto);
}

const arredondar = (n: number, casas: number) => {
  const f = 10 ** casas;
  return Math.round(n * f) / f;
};

/** Macros do item para mostrar o total ao vivo (valores inválidos contam como 0). */
export function macrosParciais(item: ItemEdicao): Macros {
  const v = (t: string) => Math.max(0, lerOuZero(t) ?? 0);
  return {
    kcal: v(item.kcal),
    proteina_g: v(item.proteina_g),
    carbo_g: v(item.carbo_g),
    gordura_g: v(item.gordura_g),
  };
}

export function totalParcial(itens: ItemEdicao[]): Macros {
  return somarMacros(itens.map(macrosParciais));
}

/** Converte e valida um item. Devolve o item pronto ou uma mensagem de erro. */
export function validarItem(item: ItemEdicao, posicao?: number): ItemNovo | string {
  const ref = posicao !== undefined ? ` (item ${posicao})` : '';
  const nome = item.nome.trim();
  if (!nome) return `Dê um nome ao alimento${ref}.`;
  const campos = [
    ['kcal', item.kcal, 'calorias'],
    ['proteina_g', item.proteina_g, 'proteína'],
    ['carbo_g', item.carbo_g, 'carboidrato'],
    ['gordura_g', item.gordura_g, 'gordura'],
  ] as const;
  const valores: Partial<Macros> = {};
  for (const [chave, texto, rotulo] of campos) {
    const n = lerOuZero(texto);
    if (n === null || n < 0) return `Valor de ${rotulo} inválido em "${nome}".`;
    valores[chave] = arredondar(n, chave === 'kcal' ? 0 : 1);
  }
  return {
    nome,
    quantidade: item.quantidade.trim(),
    kcal: valores.kcal ?? 0,
    proteina_g: valores.proteina_g ?? 0,
    carbo_g: valores.carbo_g ?? 0,
    gordura_g: valores.gordura_g ?? 0,
  };
}

export function validarItens(itens: ItemEdicao[]): { itens: ItemNovo[] } | { erro: string } {
  if (itens.length === 0) return { erro: 'Adicione pelo menos um item.' };
  const prontos: ItemNovo[] = [];
  for (let i = 0; i < itens.length; i++) {
    const r = validarItem(itens[i], itens.length > 1 ? i + 1 : undefined);
    if (typeof r === 'string') return { erro: r };
    prontos.push(r);
  }
  return { itens: prontos };
}
