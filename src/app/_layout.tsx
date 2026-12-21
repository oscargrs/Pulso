import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { Nunito_700Bold, Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Abertura } from '@/components/abertura';
import { VerificadorAtualizacao } from '@/components/aviso-atualizacao';
import { TelaErro } from '@/components/tela-erro';
import { migrar } from '@/db/migracoes';
import { aplicarAparencia, lerAparencia } from '@/lib/aparencia';

SplashScreen.preventAutoHideAsync();

/** Se algo quebrar (inclusive ao abrir o banco), mostra o motivo em vez de fechar o app. */
export { TelaErro as ErrorBoundary };

/** Prepara o banco e aplica o modo claro/escuro escolhido antes da primeira tela. */
async function iniciar(db: SQLiteDatabase) {
  await migrar(db);
  aplicarAparencia(await lerAparencia(db).catch(() => 'automatico' as const));
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // fonte dos títulos; enquanto carrega, a abertura ainda cobre a tela
  useFonts({ Nunito_700Bold, Nunito_800ExtraBold });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="pulso.db" onInit={iniciar}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Abertura />
          {/* As abas ficam num grupo; Ajustes abre por cima delas (o Android aceita no máximo 5 abas). */}
          <Stack screenOptions={{ headerShown: false }} />
          {/* Avisa quando há versão nova no GitHub */}
          <VerificadorAtualizacao />
        </ThemeProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
