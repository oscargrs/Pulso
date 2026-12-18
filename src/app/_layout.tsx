import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Abertura } from '@/components/abertura';
import { migrar } from '@/db/migracoes';
import { aplicarAparencia, lerAparencia } from '@/lib/aparencia';

SplashScreen.preventAutoHideAsync();

/** Prepara o banco e aplica o modo claro/escuro escolhido antes da primeira tela. */
async function iniciar(db: SQLiteDatabase) {
  await migrar(db);
  aplicarAparencia(await lerAparencia(db).catch(() => 'automatico' as const));
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="pulso.db" onInit={iniciar}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Abertura />
          {/* As abas ficam num grupo; Ajustes abre por cima delas (o Android aceita no máximo 5 abas). */}
          <Stack screenOptions={{ headerShown: false }} />
        </ThemeProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
