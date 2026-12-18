/**
 * Datas são guardadas no banco como ISO em horário LOCAL, sem fuso: "2026-12-18T07:30:00".
 * Assim comparações de texto (BETWEEN, LIKE '2026-12-18%') e agrupamento por dia funcionam
 * no SQLite sem conversão de fuso.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-18T07:30:00" no horário local */
export function paraIsoLocal(d: Date = new Date()): string {
  return `${chaveDia(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** "2026-12-18" no horário local */
export function chaveDia(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function deIsoLocal(iso: string): Date {
  const [data, hora = '00:00:00'] = iso.split('T');
  const [a, m, d] = data.split('-').map(Number);
  const [h, mi, s] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, h, mi, s || 0);
}

export function inicioDoDia(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function somarDias(d: Date, dias: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + dias);
  return r;
}

/** Lista de chaves de dia dos últimos n dias, do mais antigo até hoje */
export function ultimosDias(n: number, ate: Date = new Date()): string[] {
  const fim = inicioDoDia(ate);
  return Array.from({ length: n }, (_, i) => chaveDia(somarDias(fim, i - (n - 1))));
}

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const DIAS_SEMANA_LONGOS = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
] as const;

export function formatarHora(iso: string): string {
  const d = deIsoLocal(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "18/12" */
export function formatarDiaCurto(chave: string): string {
  const [, m, d] = chave.split('-');
  return `${d}/${m}`;
}

/** "qui, 18/12" */
export function formatarDiaComSemana(chave: string): string {
  const d = deIsoLocal(chave);
  return `${DIAS_SEMANA[d.getDay()].toLowerCase()}, ${formatarDiaCurto(chave)}`;
}
