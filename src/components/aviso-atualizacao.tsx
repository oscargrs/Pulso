import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Botao } from '@/components/ui';
import { FonteTitulo, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  baixarAtualizacao,
  instalar,
  procurarAtualizacao,
  pularVersao,
  versaoAtual,
  versaoPulada,
  type Atualizacao,
} from '@/lib/atualizacao';

/**
 * Janela de "versão nova": o que mudou e os botões Atualizar, Depois e Pular esta versão.
 * Ao atualizar, mostra o progresso do download e abre o instalador do Android.
 */
export function AvisoAtualizacao({
  atualizacao,
  onFechar,
}: {
  atualizacao: Atualizacao | null;
  onFechar: () => void;
}) {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  if (!atualizacao) return null;
  const a = atualizacao;

  async function atualizar() {
    setErro(null);
    if (!a.apk) {
      void Linking.openURL(a.pagina);
      return;
    }
    setProgresso(0);
    try {
      const arquivo = await baixarAtualizacao(a, setProgresso);
      setProgresso(1);
      await instalar(arquivo);
      setProgresso(null);
    } catch (e) {
      setProgresso(null);
      setErro(e instanceof Error ? e.message : 'Não deu para baixar agora. Tente de novo.');
    }
  }

  const baixando = progresso !== null;

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={baixando ? undefined : onFechar}>
      <View style={estilos.fundo}>
        <View style={[estilos.janela, { backgroundColor: tema.backgroundElement }]}>
          <View style={{ gap: Spacing.one }}>
            <ThemedText style={estilos.titulo}>Pulso {a.versao} chegou</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Você está na versão {versaoAtual()}. Atualizar mantém todos os seus dados.
            </ThemedText>
          </View>

          {a.notas ? (
            <ScrollView
              style={[estilos.notas, { backgroundColor: tema.background }]}
              contentContainerStyle={{ padding: Spacing.three }}>
              <ThemedText type="small">{a.notas}</ThemedText>
            </ScrollView>
          ) : null}

          {baixando ? (
            <View style={{ gap: Spacing.two }}>
              <BarraProgresso fracao={progresso} />
              <ThemedText type="small" themeColor="textSecondary">
                {progresso < 1
                  ? `Baixando… ${Math.round(progresso * 100)}%`
                  : 'Abrindo o instalador…'}
              </ThemedText>
            </View>
          ) : (
            <>
              {erro ? (
                <ThemedText type="small" themeColor="perigo">
                  {erro}
                </ThemedText>
              ) : null}
              <Botao
                rotulo={a.apk ? 'Atualizar agora' : 'Abrir a página da versão'}
                onPress={() => void atualizar()}
              />
              <View style={estilos.linha}>
                <Botao
                  rotulo="Depois"
                  variante="secundario"
                  onPress={onFechar}
                  style={estilos.flex}
                />
                <Botao
                  rotulo="Pular esta versão"
                  variante="secundario"
                  onPress={() => {
                    void pularVersao(db, a.versao);
                    onFechar();
                  }}
                  style={estilos.flex}
                />
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Na primeira vez, o Android pede para permitir que o Pulso instale apps.
              </ThemedText>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** Procura uma versão nova uma vez, pouco depois de abrir o app, sem atrapalhar se falhar. */
export function VerificadorAtualizacao() {
  const db = useSQLiteContext();
  const [atualizacao, setAtualizacao] = useState<Atualizacao | null>(null);

  useEffect(() => {
    const espera = setTimeout(async () => {
      try {
        const nova = await procurarAtualizacao();
        if (nova && nova.versao !== (await versaoPulada(db))) setAtualizacao(nova);
      } catch {
        // sem internet ou GitHub fora do ar: tenta na próxima abertura
      }
    }, 2500);
    return () => clearTimeout(espera);
  }, [db]);

  return <AvisoAtualizacao atualizacao={atualizacao} onFechar={() => setAtualizacao(null)} />;
}

const estilos = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  janela: { borderRadius: Radius.grande, padding: Spacing.four, gap: Spacing.three },
  titulo: { fontFamily: FonteTitulo, fontSize: 24, lineHeight: 30 },
  notas: { maxHeight: 220, borderRadius: Radius.pequeno },
  linha: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
