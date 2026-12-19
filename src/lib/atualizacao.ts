/**
 * Atualização pelo GitHub: compara a versão do app com a última release publicada, baixa o
 * APK certo para o processador do celular e abre o instalador do Android.
 *
 * Funciona como no Clipik: cada release tem a tag vX.Y.Z e três APKs
 * (Pulso-android-arm64.apk, Pulso-android-armeabi-v7a.apk e Pulso-android-x86_64.apk).
 * Como todos são assinados com a mesma chave, a instalação vai por cima e os dados ficam.
 */
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import * as ArquivoLegado from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import type { SQLiteDatabase } from 'expo-sqlite';

import { lerConfig, salvarConfig } from '@/db/config';

export const REPOSITORIO = 'oscargrs/Pulso';
const API = `https://api.github.com/repos/${REPOSITORIO}/releases/latest`;
export const PAGINA_RELEASES = `https://github.com/${REPOSITORIO}/releases/latest`;
const CHAVE_PULAR = 'atualizacao_pular';
const TEMPO_LIMITE_MS = 10000;

export type Atualizacao = {
  versao: string;
  notas: string;
  pagina: string;
  /** Endereço do APK deste celular; null se a release não tiver um para ele */
  apk: string | null;
  tamanho: number;
};

export function versaoAtual(): string {
  return Application.nativeApplicationVersion ?? '0';
}

/** Nome do APK desta arquitetura nas releases. */
export function nomeDoApk(): string {
  const abis = Device.supportedCpuArchitectures ?? [];
  if (abis[0] === 'x86_64') return 'Pulso-android-x86_64.apk';
  if (abis.includes('arm64-v8a')) return 'Pulso-android-arm64.apk';
  if (abis.includes('armeabi-v7a')) return 'Pulso-android-armeabi-v7a.apk';
  return 'Pulso-android-arm64.apk';
}

/** "1.10.0" é mais nova que "1.9.2": compara número a número. */
export function eMaisNova(remota: string, local: string): boolean {
  const partes = (v: string) => {
    const n = (v.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    while (n.length < 3) n.push(0);
    return n;
  };
  const r = partes(remota);
  const l = partes(local);
  for (let i = 0; i < 3; i++) if (r[i] !== l[i]) return r[i] > l[i];
  return false;
}

/** Notas da release (Markdown) em texto simples, sem tabelas nem links. */
export function notasSimples(md: string, maxLinhas = 14): string {
  const saida: string[] = [];
  for (const bruta of md.split('\n')) {
    let linha = bruta.trim();
    if (linha.startsWith('|') || (linha !== '' && /^[-|: ]+$/.test(linha))) continue;
    linha = linha
      .replace(/^#+\s*/, '')
      .replace(/^>\s*/, '')
      .replace(/^[-*]\s+/, '• ')
      .replace(/\*\*|__|`/g, '')
      // itálico com um asterisco ou sublinhado: *Ajustes* → Ajustes
      .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,:;!?]|$)/g, '$1$2')
      .replace(/\[([^\]]+)]\([^)]+\)/g, '$1');
    if (linha !== '' || (saida.at(-1) ?? '') !== '') saida.push(linha);
  }
  const linhas = saida.join('\n').trim().split('\n');
  return linhas.slice(0, maxLinhas).join('\n') + (linhas.length > maxLinhas ? '\n…' : '');
}

/** Devolve a release mais nova, ou null se o app já está em dia. Lança erro se não conseguir ver. */
export async function procurarAtualizacao(): Promise<Atualizacao | null> {
  const controle = new AbortController();
  const tempo = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const r = await fetch(API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controle.signal,
    });
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
    const json = (await r.json()) as {
      tag_name?: string;
      body?: string;
      html_url?: string;
      assets?: { name: string; browser_download_url: string; size: number }[];
    };
    const versao = (json.tag_name ?? '').replace(/^v/i, '');
    if (!versao || !eMaisNova(versao, versaoAtual())) return null;
    const nome = nomeDoApk().toLowerCase();
    const arquivo = json.assets?.find((a) => a.name.toLowerCase() === nome);
    return {
      versao,
      notas: notasSimples(json.body ?? ''),
      pagina: json.html_url || PAGINA_RELEASES,
      apk: arquivo?.browser_download_url ?? null,
      tamanho: arquivo?.size ?? 0,
    };
  } finally {
    clearTimeout(tempo);
  }
}

export async function versaoPulada(db: SQLiteDatabase): Promise<string | null> {
  return lerConfig(db, CHAVE_PULAR);
}

export async function pularVersao(db: SQLiteDatabase, versao: string) {
  await salvarConfig(db, CHAVE_PULAR, versao);
}

/** Baixa o APK para o cache do app, informando o progresso de 0 a 1. */
export async function baixarAtualizacao(
  a: Atualizacao,
  aoProgredir: (fracao: number) => void
): Promise<string> {
  if (!a.apk) throw new Error('Esta versão não tem um APK para este celular.');
  const pasta = `${ArquivoLegado.cacheDirectory}atualizacao/`;
  const destino = `${pasta}Pulso-${a.versao}.apk`;
  // Já baixado (a pessoa fechou o instalador antes de confirmar): não baixa de novo
  const existente = await ArquivoLegado.getInfoAsync(destino);
  if (existente.exists && a.tamanho > 0 && existente.size === a.tamanho) return destino;

  await ArquivoLegado.deleteAsync(pasta, { idempotent: true });
  await ArquivoLegado.makeDirectoryAsync(pasta, { intermediates: true });
  const tarefa = ArquivoLegado.createDownloadResumable(a.apk, destino, {}, (p) => {
    const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : a.tamanho;
    if (total > 0) aoProgredir(Math.min(1, p.totalBytesWritten / total));
  });
  const r = await tarefa.downloadAsync();
  if (!r || r.status !== 200) throw new Error('O download falhou. Tente de novo.');
  const baixado = await ArquivoLegado.getInfoAsync(destino);
  if (!baixado.exists || (a.tamanho > 0 && baixado.size !== a.tamanho)) {
    await ArquivoLegado.deleteAsync(destino, { idempotent: true });
    throw new Error('O arquivo baixado veio incompleto. Tente de novo.');
  }
  return destino;
}

/** Abre o instalador do Android. Na primeira vez ele pede para permitir instalar pelo Pulso. */
export async function instalar(arquivo: string) {
  const uri = await ArquivoLegado.getContentUriAsync(arquivo);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: uri,
    type: 'application/vnd.android.package-archive',
    // FLAG_GRANT_READ_URI_PERMISSION
    flags: 1,
  });
}
