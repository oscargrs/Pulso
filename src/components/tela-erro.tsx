import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { motivoDaFalha } from '@/hooks/use-carga';

/** Tela de último caso: o app não conseguiu abrir ou uma tela quebrou. */
export function TelaErro({ error, retry }: ErrorBoundaryProps) {
  const cores = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];

  useEffect(() => {
    // o erro pode vir antes da primeira tela, com a abertura azul ainda na frente
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <View style={[estilos.fundo, { backgroundColor: cores.background }]}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <ThemedText type="subtitle">O Pulso não conseguiu abrir</ThemedText>
        <ThemedText type="small">{motivoDaFalha(error)}</ThemedText>
        <Botao rotulo="Tentar de novo" onPress={() => void retry()} />
        <ThemedText type="small" themeColor="textSecondary">
          Se continuar, feche e abra o app. Não desinstale: desinstalar apaga os seus dados.
        </ThemedText>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1 },
  conteudo: { flexGrow: 1, justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
});
