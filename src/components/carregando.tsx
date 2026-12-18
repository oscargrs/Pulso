import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

/** Largura e altura do batimento que corre pela linha (o mesmo desenho do logo) */
const PULSO_L = 56;
const PULSO_A = 36;
const ESPESSURA = 3.5;
const BATIMENTO = 'M2 22 H14 L20 12 L26 29 L33 5 L40 22 H54';

/**
 * Carregando do Pulso: uma linha reta, com a mesma grossura do logo, e o batimento
 * correndo por ela da esquerda para a direita; some no fim e volta do começo.
 */
export function Carregando({
  cor,
  largura = 150,
  style,
}: {
  cor: string;
  largura?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progresso = useSharedValue(0);

  useEffect(() => {
    progresso.set(
      withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, false)
    );
    return () => cancelAnimation(progresso);
  }, [progresso]);

  const movimento = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progresso.value, [0, 1], [-PULSO_L, largura]) }],
    opacity: interpolate(progresso.value, [0, 0.15, 0.8, 1], [0, 1, 1, 0]),
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      style={[estilos.caixa, { width: largura }, style]}>
      <View style={[estilos.linha, { backgroundColor: cor }]} />
      <Animated.View style={[estilos.pulso, movimento]}>
        <Svg width={PULSO_L} height={PULSO_A} viewBox={`0 0 ${PULSO_L} ${PULSO_A}`}>
          <Path
            d={BATIMENTO}
            stroke={cor}
            strokeWidth={ESPESSURA}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { height: PULSO_A, overflow: 'hidden', alignSelf: 'center' },
  // mesma grossura e cor do traço do batimento, para a linha parecer a continuação dele
  linha: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 22 - ESPESSURA / 2,
    height: ESPESSURA,
    borderRadius: ESPESSURA / 2,
  },
  pulso: { position: 'absolute', left: 0, top: 0 },
});
