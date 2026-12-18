const fmt0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const fmt1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatarInteiro = (n: number) => fmt0.format(n);
export const formatarDecimal = (n: number) => fmt1.format(n);

/** "1,5 L" a partir de 1000 ml, senão "350 ml" */
export function formatarMl(ml: number): string {
  return ml >= 1000 ? `${fmt1.format(ml / 1000)} L` : `${fmt0.format(ml)} ml`;
}

/** Aceita "72,4" ou "72.4". Devolve null se não for um número válido. */
export function lerNumero(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'));
  return Number.isFinite(n) && texto.trim() !== '' ? n : null;
}
