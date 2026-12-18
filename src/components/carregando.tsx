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
/** Altura da linha reta dentro do desenho */
const BASE = 22;
/** Onde o batimento sai da linha e onde volta para ela (em x, dentro do desenho) */
const SOBE = 14;
const VOLTA = 40;
const BATIMENTO = `M0 ${BASE} H${SOBE} L20 12 L26 29 L33 5 L${VOLTA} ${BASE} H${PULSO_L}`;

/**
 * Carregando do Pulso: uma linha reta, com a mesma grossura do logo, e o batimento
 * correndo por ela da esquerda para a direita. A linha tem um vão exatamente onde o
 * batimento está, para ele parecer feito da própria linha. Entra pela esquerda, sai
 * pela direita e volta do começo.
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
      withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, false)
    );
    return () => cancelAnimation(progresso);
  }, [progresso]);

  const posicao = (p: number) => {
    'worklet';
    return interpolate(p, [0, 1], [-PULSO_L, largura]);
  };

  const pulso = useAnimatedStyle(() => ({
    transform: [{ translateX: posicao(progresso.value) }],
  }));
  // linha antes do batimento
  const antes = useAnimatedStyle(() => ({
    width: Math.max(0, posicao(progresso.value) + SOBE),
  }));
  // linha depois do batimento
  const depois = useAnimatedStyle(() => ({
    left: Math.max(0, posicao(progresso.value) + VOLTA),
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      style={[estilos.caixa, { width: largura }, style]}>
      <Animated.View style={[estilos.linha, { left: 0, backgroundColor: cor }, antes]} />
      <Animated.View style={[estilos.linha, { right: 0, backgroundColor: cor }, depois]} />
      <Animated.View style={[estilos.pulso, pulso]}>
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
    top: BASE - ESPESSURA / 2,
    height: ESPESSURA,
    borderRadius: ESPESSURA / 2,
  },
  pulso: { position: 'absolute', left: 0, top: 0 },
});
