import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { chaveDia } from '@/lib/datas';

/** Tabelas incluídas no backup. Ao criar uma tabela nova, adicione aqui. */
const TABELAS = [
  'perfil',
  'agua_registros',
  'recipientes',
  'pesagens',
  'lembretes',
  'config',
  'refeicoes',
  'refeicao_itens',
  'comidas_frequentes',
] as const;

type Backup = {
  app: 'pulso';
  versao_banco: number;
  gerado_em: string;
  tabelas: Record<string, Record<string, unknown>[]>;
};

export async function exportarBackup(db: SQLiteDatabase) {
  const versao = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const tabelas: Backup['tabelas'] = {};
  for (const t of TABELAS) {
    tabelas[t] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}`);
  }
  const backup: Backup = {
    app: 'pulso',
    versao_banco: versao?.user_version ?? 0,
    gerado_em: new Date().toISOString(),
    tabelas,
  };

  const arquivo = new File(Paths.cache, `pulso-backup-${chaveDia()}.json`);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  await arquivo.write(JSON.stringify(backup));

  await Sharing.shareAsync(arquivo.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Salvar backup do Pulso',
  });
}

/**
 * Abre o seletor de arquivo e substitui TODOS os dados atuais pelos do backup.
 * Devolve false se o usuário cancelou.
 */
export async function importarBackup(db: SQLiteDatabase): Promise<boolean> {
  const escolha = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (escolha.canceled) return false;

  const texto = await new File(escolha.assets[0].uri).text();
  let backup: Backup;
  try {
    backup = JSON.parse(texto);
  } catch {
    throw new Error('O arquivo escolhido não é um backup válido.');
  }
  if (backup?.app !== 'pulso' || typeof backup.tabelas !== 'object') {
    throw new Error('O arquivo escolhido não é um backup do Pulso.');
  }
  const atual = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (backup.versao_banco > (atual?.user_version ?? 0)) {
    throw new Error('Este backup é de uma versão mais nova do app. Atualize o app antes.');
  }

  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const t of TABELAS) {
      const linhas = backup.tabelas[t];
      if (!Array.isArray(linhas)) continue;
      await tx.runAsync(`DELETE FROM ${t}`);
      for (const linha of linhas) {
        const colunas = Object.keys(linha);
        if (colunas.length === 0) continue;
        const marcadores = colunas.map(() => '?').join(', ');
        await tx.runAsync(
          `INSERT INTO ${t} (${colunas.join(', ')}) VALUES (${marcadores})`,
          colunas.map((c) => linha[c] as string | number | null)
        );
      }
    }
    const perfil = await tx.getFirstAsync('SELECT id FROM perfil WHERE id = 1');
    if (!perfil) await tx.runAsync('INSERT INTO perfil (id) VALUES (1)');
  });
  return true;
}
