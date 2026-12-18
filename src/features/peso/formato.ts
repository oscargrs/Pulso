import { deIsoLocal } from '@/lib/datas';
import { formatarDecimal } from '@/lib/numeros';

/** "72,4 kg" */
export const formatarKg = (kg: number) => `${formatarDecimal(kg)} kg`;

/** "+0,8 kg", "−1,2 kg" ou "0,0 kg" */
export function formatarVariacao(kg: number): string {
  const arredondado = Math.round(kg * 10) / 10;
  if (arredondado === 0) return '0,0 kg';
  const sinal = arredondado > 0 ? '+' : '−';
  return `${sinal}${formatarDecimal(Math.abs(arredondado))} kg`;
}

/** "agora há pouco", "há 25 min", "há 3 h", "ontem", "há 4 dias" */
export function haQuantoTempo(iso: string, agora: Date = new Date()): string {
  const data = deIsoLocal(iso);
  const minutos = Math.floor((agora.getTime() - data.getTime()) / 60000);
  if (minutos < 1) return 'agora há pouco';
  if (minutos < 60) return `há ${minutos} min`;
  const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const inicioDia = new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime();
  const dias = Math.round((inicioHoje - inicioDia) / 86400000);
  if (dias <= 0) return `há ${Math.floor(minutos / 60)} h`;
  if (dias === 1) return 'ontem';
  return `há ${dias} dias`;
}
