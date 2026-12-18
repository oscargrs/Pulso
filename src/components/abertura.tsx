import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeOut } from 'react-native-reanimated';

/** Mesmo azul da abertura nativa (app.json → expo-splash-screen). */
export const AZUL_ABERTURA = '#208AEF';

/**
 * Continua a abertura nativa (marca do Pulso no azul) e some com um esmaecer curto,
 * revelando o app. Fica no topo da árvore, por cima de tudo.
 */
export function Abertura() {
  const [pronta, setPronta] = useState(false);
  const [visivel, setVisivel] = useState(true);

  if (!visivel) return null;

  return pronta ? (
    <Animated.View
      exiting={FadeOut.duration(320).easing(Easing.out(Easing.exp))}
      style={estilos.fundo}
      onLayout={() => setTimeout(() => setVisivel(false), 120)}>
      <Image style={estilos.marca} source={require('@/assets/images/pulso-marca.png')} />
    </Animated.View>
  ) : (
    <View
      onLayout={() => {
        SplashScreen.hideAsync().finally(() => setPronta(true));
      }}
      style={estilos.fundo}>
      <Image style={estilos.marca} source={require('@/assets/images/pulso-marca.png')} />
    </View>
  );
}

const estilos = StyleSheet.create({
  fundo: {
    ...StyleSheet.absoluteFill,
    backgroundColor: AZUL_ABERTURA,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  marca: { width: 76, height: 76 },
});
