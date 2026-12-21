/**
 * Componentes básicos compartilhados por todas as telas.
 * Use estes em vez de recriar estilos em cada módulo.
 */
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { router, useFocusEffect, useRoute, type Href } from 'expo-router';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Carregando } from '@/components/carregando';
import { ThemedText } from '@/components/themed-text';
import { FonteTitulo, MaxContentWidth, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import type { Carga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';

/**
 * O Android redimensiona a janela quando o teclado abre, mas o ScrollView não rola sozinho
 * até o campo focado. A Tela ativa registra aqui uma função que faz essa rolagem.
 */
let rolarAteCampoFocado: (() => void) | null = null;

/** Chame no onFocus de um TextInput próprio (o Campo já chama). */
export function mostrarCampoFocado() {
  setTimeout(() => rolarAteCampoFocado?.(), 150);
}

/** Botão só com ícone, com área de toque de 48px */
export function BotaoIcone({
  icone,
  rotulo,
  onPress,
}: {
  icone: SymbolViewProps['name'];
  rotulo: string;
  onPress: () => void;
}) {
  const tema = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      hitSlop={4}
      style={({ pressed }) => [
        estilos.botaoIcone,
        pressed && { backgroundColor: tema.backgroundElement },
      ]}>
      <SymbolView name={icone} size={26} tintColor={tema.text} />
    </Pressable>
  );
}

/** Abas na ordem da barra de baixo, para trocar deslizando o dedo para os lados */
const ABAS: Href[] = ['/', '/agua', '/comida', '/peso', '/saude'];
/** Nome de cada aba como rota, na mesma ordem */
const ROTAS_DAS_ABAS = ['index', 'agua', 'comida', 'peso', 'saude'];

/** Posição da aba desta tela (-1 fora das abas). Usa a própria rota, não o endereço atual. */
function useIndiceDaAba() {
  return ROTAS_DAS_ABAS.indexOf(useRoute().name);
}
const DISTANCIA_MINIMA = 70;
const VELOCIDADE_MINIMA = 600;

/** Índice da última aba que ficou na frente, para saber de que lado a nova entra */
let ultimaAba = -1;

function irParaAba(indice: number, deslocamento: SharedValue<number>) {
  router.navigate(ABAS[indice]);
  // garante que a tela que saiu volte ao lugar, mesmo se a troca de aba não acontecer
  setTimeout(() => {
    if (ultimaAba !== indice) deslocamento.set(0);
  }, 400);
}

/**
 * Arrastar para os lados leva junto a tela (ela segue o dedo). Soltando longe o bastante,
 * ela sai pelo lado e a aba vizinha entra deslizando do lado oposto. Trocar pela barra de
 * baixo faz a mesma entrada, para o movimento ser sempre o mesmo.
 */
function useDeslizarEntreAbas() {
  const deslocamento = useSharedValue(0);
  const atual = useIndiceDaAba();
  const { width } = useWindowDimensions();

  useFocusEffect(
    useCallback(() => {
      if (atual < 0) return;
      const anterior = ultimaAba;
      ultimaAba = atual;
      if (anterior >= 0 && anterior !== atual) {
        deslocamento.set((atual > anterior ? 1 : -1) * width * 0.22);
        deslocamento.set(withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) }));
      } else {
        deslocamento.set(0);
      }
      return () => {
        deslocamento.set(0);
      };
    }, [atual, width, deslocamento])
  );

  const gesto = usePanGesture({
    enabled: atual >= 0,
    // só reage a um arrasto claramente horizontal, para não brigar com a rolagem
    activeOffsetX: [-20, 20],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      const temVizinha = e.translationX < 0 ? atual < ABAS.length - 1 : atual > 0;
      // na primeira e na última aba a tela só cede um pouco, como um elástico
      deslocamento.set(temVizinha ? e.translationX : e.translationX * 0.2);
    },
    onDeactivate: (e) => {
      'worklet';
      const lado = e.translationX < 0 ? 1 : -1;
      const destino = atual + lado;
      const passou =
        Math.abs(e.translationX) > DISTANCIA_MINIMA || Math.abs(e.velocityX) > VELOCIDADE_MINIMA;
      if (!e.canceled && passou && destino >= 0 && destino < ABAS.length) {
        deslocamento.set(
          withTiming(
            -lado * width * 0.6,
            { duration: 150, easing: Easing.in(Easing.quad) },
            (terminou) => {
              if (terminou) scheduleOnRN(irParaAba, destino, deslocamento);
            }
          )
        );
      } else {
        deslocamento.set(withSpring(0, { damping: 20, stiffness: 240 }));
      }
    },
  });
  return { gesto, deslocamento };
}

type Tom = 'hoje' | 'agua' | 'comida' | 'peso' | 'saude' | 'neutro';

/** Duas cores por tela: a de cima no topo, e a segunda aparece conforme se rola. */
const FUNDOS: Record<Tom, [string, string]> = {
  hoje: ['#2386F0', '#9A6BFF'],
  agua: ['#2386F0', '#1FC2C9'],
  comida: ['#FF8A5B', '#DB3A6E'],
  peso: ['#9A6BFF', '#4F86F7'],
  saude: ['#1FB57A', '#2386F0'],
  neutro: ['#2386F0', '#9A6BFF'],
};
const TOM_DA_ABA: Tom[] = ['hoje', 'agua', 'comida', 'peso', 'saude'];

function rgba(hex: string, alfa: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}

/** Brilho colorido atrás do conteúdo, que muda de cor aos poucos com a rolagem. */
function FundoDegrade({ tom, rolagem }: { tom: Tom; rolagem: SharedValue<number> }) {
  const [a, b] = FUNDOS[tom];
  const forca = tom === 'neutro' ? 0.1 : 0.2;
  const primeira = useAnimatedStyle(() => ({
    opacity: interpolate(rolagem.value, [0, 600], [1, 0.25], Extrapolation.CLAMP),
  }));
  const segunda = useAnimatedStyle(() => ({
    opacity: interpolate(rolagem.value, [0, 600], [0.15, 1], Extrapolation.CLAMP),
  }));
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          estilos.brilho,
          {
            experimental_backgroundImage: `linear-gradient(180deg, ${rgba(a, forca)} 0%, ${rgba(a, 0)} 60%)`,
          },
          primeira,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          estilos.brilho,
          {
            experimental_backgroundImage: `linear-gradient(180deg, ${rgba(b, forca)} 0%, ${rgba(b, 0)} 70%)`,
          },
          segunda,
        ]}
      />
    </>
  );
}

/**
 * Entrada do conteúdo: sobe alguns pixels até o lugar. De propósito não mexe na opacidade.
 * Com `entering={FadeIn}` o conteúdo nascia transparente e, quando a animação não rodava
 * (animações desligadas, celular ocupado), a tela ficava vazia até reiniciar o app.
 */
function Entrada({ children }: { children: ReactNode }) {
  const y = useSharedValue(10);
  useEffect(() => {
    y.set(withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) }));
  }, [y]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[estilos.pilha, estilo]}>{children}</Animated.View>;
}

/** Símbolo de carregando, aviso de demora ou motivo do erro, com "Tentar de novo". */
export function EstadoCarga({
  carga,
  cor,
  textoDemora = 'Está demorando mais que o normal para ler os dados do celular.',
}: {
  carga?: Carga;
  cor: string;
  textoDemora?: string;
}) {
  if (carga?.erro) {
    return (
      <Cartao titulo="Não deu para carregar">
        <ThemedText type="small" accessibilityLiveRegion="polite">
          {carga.erro}
        </ThemedText>
        <Botao rotulo="Tentar de novo" onPress={() => void carga.recarregar()} />
      </Cartao>
    );
  }
  return (
    <View style={estilos.carga}>
      <Carregando cor={cor} />
      {carga?.demorando ? (
        <>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            accessibilityLiveRegion="polite"
            style={estilos.cargaTexto}>
            {textoDemora}
          </ThemedText>
          <Botao
            rotulo="Tentar de novo"
            variante="secundario"
            onPress={() => void carga.recarregar()}
          />
        </>
      ) : null}
    </View>
  );
}

/** Tela com rolagem, título e espaço para a barra de abas */
export function Tela({
  titulo,
  subtitulo,
  children,
  carregando,
  carga,
  textoDemora,
  acao,
  voltar,
}: {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  carregando?: boolean;
  /** Situação da leitura (useCarga), para mostrar demora e erro em vez de ficar em branco */
  carga?: Carga;
  textoDemora?: string;
  /** Botão à direita do título. Nas abas, sem isto, aparece o de Ajustes. */
  acao?: ReactNode;
  /** Mostra o botão de voltar, para telas abertas por cima das abas */
  voltar?: boolean;
}) {
  const tema = useTheme();
  const { width } = useWindowDimensions();
  const indiceAba = useIndiceDaAba();
  const tom = TOM_DA_ABA[indiceAba] ?? 'neutro';
  const { gesto: deslizar, deslocamento } = useDeslizarEntreAbas();
  const rolagem = useAnimatedRef<Animated.ScrollView>();
  const posicao = useSharedValue(0);

  const aoRolar = useAnimatedScrollHandler((e) => {
    posicao.value = e.contentOffset.y;
  });

  const movimento = useAnimatedStyle(() => ({
    transform: [{ translateX: deslocamento.value }],
    opacity: interpolate(
      Math.abs(deslocamento.value),
      [0, width * 0.6],
      [1, 0.3],
      Extrapolation.CLAMP
    ),
  }));

  useEffect(() => {
    const rolar = () => {
      const campo = TextInput.State.currentlyFocusedInput();
      const teclado = Keyboard.metrics();
      if (!campo || !teclado || !rolagem.current) return;
      campo.measureInWindow((_x, y, _l, altura) => {
        const folga = Spacing.five;
        const excesso = y + altura + folga - teclado.screenY;
        if (excesso > 0) {
          rolagem.current?.scrollTo({ y: posicao.value + excesso, animated: true });
        }
      });
    };
    rolarAteCampoFocado = rolar;
    const inscricao = Keyboard.addListener('keyboardDidShow', () => setTimeout(rolar, 50));
    return () => {
      inscricao.remove();
      if (rolarAteCampoFocado === rolar) rolarAteCampoFocado = null;
    };
  }, [rolagem, posicao]);

  return (
    <GestureDetector gesture={deslizar}>
      <View style={[estilos.fundo, { backgroundColor: tema.background }]}>
        <FundoDegrade tom={tom} rolagem={posicao} />
        <SafeAreaView edges={['top']} style={estilos.fundo}>
          <Animated.ScrollView
            ref={rolagem}
            onScroll={aoRolar}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            style={movimento}
            contentContainerStyle={estilos.conteudo}
            keyboardShouldPersistTaps="handled">
            <View style={estilos.cabecalhoLinha}>
              {voltar ? (
                <BotaoIcone
                  icone={{ ios: 'chevron.left', android: 'arrow_back' }}
                  rotulo="Voltar"
                  onPress={() => router.back()}
                />
              ) : null}
              <View style={[estilos.cabecalho, { flex: 1 }]}>
                <ThemedText style={estilos.titulo}>{titulo}</ThemedText>
                {subtitulo ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {subtitulo}
                  </ThemedText>
                ) : null}
              </View>
              {acao ??
                (indiceAba >= 0 ? (
                  // Ajustes ao alcance em qualquer aba, sempre no mesmo canto
                  <BotaoIcone
                    icone={{ ios: 'gearshape', android: 'settings' }}
                    rotulo="Ajustes"
                    onPress={() => router.navigate('/ajustes')}
                  />
                ) : null)}
            </View>
            {carregando ? (
              <EstadoCarga carga={carga} cor={FUNDOS[tom][0]} textoDemora={textoDemora} />
            ) : (
              <Entrada>
                {/* já havia dados na tela, mas a última leitura falhou */}
                {carga?.erro ? <EstadoCarga carga={carga} cor={FUNDOS[tom][0]} /> : null}
                {children}
              </Entrada>
            )}
          </Animated.ScrollView>
        </SafeAreaView>
      </View>
    </GestureDetector>
  );
}

export function Cartao({
  children,
  titulo,
  acao,
  style,
}: {
  children: ReactNode;
  titulo?: string;
  acao?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const tema = useTheme();
  return (
    <View style={[estilos.cartao, { backgroundColor: tema.backgroundElement }, style]}>
      {titulo || acao ? (
        <View style={estilos.cartaoCabecalho}>
          {titulo ? <ThemedText style={estilos.cartaoTitulo}>{titulo}</ThemedText> : <View />}
          {acao}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type VarianteBotao = 'primario' | 'secundario' | 'perigo' | 'texto';

export function Botao({
  rotulo,
  onPress,
  variante = 'primario',
  cor,
  desabilitado,
  style,
  compacto,
}: {
  rotulo: string;
  onPress: () => void;
  variante?: VarianteBotao;
  /** cor de destaque (ex.: 'agua', 'peso'); padrão 'primary' */
  cor?: ThemeColor;
  desabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
  compacto?: boolean;
}) {
  const tema = useTheme();
  const destaque = tema[cor ?? 'primary'];
  const fundo =
    variante === 'primario'
      ? destaque
      : variante === 'perigo'
        ? tema.perigo
        : variante === 'secundario'
          ? tema.backgroundSelected
          : 'transparent';
  const corTexto =
    variante === 'primario' || variante === 'perigo'
      ? tema.onPrimary
      : variante === 'texto'
        ? destaque
        : tema.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={onPress}
      disabled={desabilitado}
      style={({ pressed }) => [
        estilos.botao,
        compacto && estilos.botaoCompacto,
        { backgroundColor: fundo, opacity: desabilitado ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <ThemedText
        style={[estilos.botaoTexto, compacto && estilos.botaoTextoCompacto, { color: corTexto }]}>
        {rotulo}
      </ThemedText>
    </Pressable>
  );
}

export function Campo({
  rotulo,
  style,
  ...props
}: TextInputProps & { rotulo?: string; style?: StyleProp<ViewStyle> }) {
  const tema = useTheme();
  return (
    <View style={[{ gap: Spacing.one }, style]}>
      {rotulo ? (
        <ThemedText type="small" themeColor="textSecondary">
          {rotulo}
        </ThemedText>
      ) : null}
      <TextInput
        placeholderTextColor={tema.textSecondary}
        {...props}
        onFocus={(e) => {
          props.onFocus?.(e);
          if (Keyboard.isVisible()) mostrarCampoFocado();
        }}
        style={[
          estilos.campo,
          { color: tema.text, borderColor: tema.border, backgroundColor: tema.background },
          props.editable === false && { opacity: 0.6 },
        ]}
      />
    </View>
  );
}

/** Número grande com rótulo, para resumos */
export function Destaque({
  valor,
  rotulo,
  cor,
}: {
  valor: string;
  rotulo: string;
  cor?: ThemeColor;
}) {
  const tema = useTheme();
  return (
    <View style={{ gap: Spacing.half }}>
      <ThemedText style={[estilos.destaque, cor && { color: tema[cor] }]}>{valor}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {rotulo}
      </ThemedText>
    </View>
  );
}

export function BarraProgresso({ fracao, cor = 'primary' }: { fracao: number; cor?: ThemeColor }) {
  const tema = useTheme();
  const f = Math.max(0, Math.min(1, fracao));
  return (
    <View style={[estilos.trilho, { backgroundColor: tema.backgroundSelected }]}>
      <View style={[estilos.preenchido, { width: `${f * 100}%`, backgroundColor: tema[cor] }]} />
    </View>
  );
}

/** Seletor de opções em pílulas (ex.: Semana / Mês / Ano) */
export function Segmentos<T extends string>({
  opcoes,
  valor,
  onChange,
}: {
  /** `cor` pinta a opção escolhida (ex.: rosa e azul) em vez do branco padrão */
  opcoes: { valor: T; rotulo: string; cor?: string }[];
  valor: T;
  onChange: (v: T) => void;
}) {
  const tema = useTheme();
  return (
    <View style={[estilos.segmentos, { backgroundColor: tema.backgroundSelected }]}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: ativo }}
            onPress={() => onChange(o.valor)}
            style={[
              estilos.segmento,
              ativo && { backgroundColor: o.cor ?? tema.backgroundElement },
            ]}>
            <ThemedText
              type={ativo && o.cor ? 'smallBold' : 'small'}
              themeColor={ativo ? 'text' : 'textSecondary'}
              style={ativo && o.cor ? { color: '#FFFFFF' } : undefined}>
              {o.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Cor do fundo do painel, usada no texto dos botões e campos brancos dentro dele */
const CorDoHeroi = createContext('#0A5EC4');

const TONS_HEROI = {
  agua: ['heroiTopo', 'heroiBase'],
  comida: ['comidaTopo', 'comidaBase'],
  peso: ['pesoTopo', 'pesoBase'],
  bike: ['bikeTopo', 'bikeBase'],
} as const;

/**
 * Painel colorido do topo de cada tela, para o que importa agora. A água fica no azul da
 * abertura; comida vai do coral ao rosa e peso do violeta ao anil. Texto e botões dentro
 * dele usam as cores "onHeroi".
 */
export function Heroi({
  children,
  style,
  tom = 'agua',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tom?: keyof typeof TONS_HEROI;
}) {
  const tema = useTheme();
  const [topo, base] = TONS_HEROI[tom];
  return (
    <CorDoHeroi.Provider value={tema[base]}>
      <View
        style={[
          estilos.heroi,
          {
            backgroundColor: tema[base],
            experimental_backgroundImage: `linear-gradient(160deg, ${tema[topo]}, ${tema[base]})`,
          },
          style,
        ]}>
        {/* círculos de luz suave, para o painel não ficar chapado */}
        <View pointerEvents="none" style={estilos.heroiLuz} />
        <View pointerEvents="none" style={estilos.heroiLuzMenor} />
        {children}
      </View>
    </CorDoHeroi.Provider>
  );
}

/** Botão para dentro do Heroi: branco (principal) ou translúcido (secundário). */
export function BotaoHeroi({
  rotulo,
  onPress,
  secundario,
  style,
  acessivel,
}: {
  rotulo: string;
  onPress: () => void;
  secundario?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Rótulo falado, quando o visível é curto demais (ex.: "+250") */
  acessivel?: string;
}) {
  const tema = useTheme();
  const corDoPainel = useContext(CorDoHeroi);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={acessivel ?? rotulo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.botao,
        {
          backgroundColor: secundario ? 'rgba(255,255,255,0.18)' : '#FFFFFF',
          opacity: pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      <ThemedText style={[estilos.botaoTexto, { color: secundario ? tema.onHeroi : corDoPainel }]}>
        {rotulo}
      </ThemedText>
    </Pressable>
  );
}

/** Número grande do Heroi, com complemento menor ao lado (ex.: "700 ml  de 2,0 L"). */
export function NumeroHeroi({
  valor,
  complemento,
  acessivel,
}: {
  valor: string;
  complemento?: string;
  acessivel?: string;
}) {
  const tema = useTheme();
  return (
    <ThemedText
      style={[estilos.heroiValor, { color: tema.onHeroi }]}
      accessibilityLabel={acessivel ?? [valor, complemento].filter(Boolean).join(' ')}>
      {valor}
      {complemento ? (
        <ThemedText style={[estilos.heroiComplemento, { color: tema.onHeroiSuave }]}>
          {'  '}
          {complemento}
        </ThemedText>
      ) : null}
    </ThemedText>
  );
}

/** Linha de texto pequeno do Heroi: rótulo à esquerda e situação à direita. */
export function RotulosHeroi({ esquerda, direita }: { esquerda: string; direita?: string }) {
  const tema = useTheme();
  return (
    <View style={estilos.heroiRotulos}>
      <ThemedText style={[estilos.heroiRotulo, { color: tema.onHeroiSuave }]}>
        {esquerda}
      </ThemedText>
      {direita ? (
        <ThemedText style={[estilos.heroiRotulo, { color: tema.onHeroiSuave }]}>
          {direita}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Barra de progresso branca sobre o Heroi; enche devagar quando o valor muda. */
export function NivelHeroi({ fracao }: { fracao: number }) {
  const f = Math.max(0, Math.min(1, fracao));
  const nivel = useSharedValue(0);
  useEffect(() => {
    nivel.set(withTiming(f, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [f, nivel]);
  const largura = useAnimatedStyle(() => ({ width: `${nivel.value * 100}%` }));
  return (
    <View style={estilos.heroiTrilho}>
      <Animated.View style={[estilos.heroiNivel, largura]} />
    </View>
  );
}

/** Campo de texto branco para dentro do Heroi. */
export function CampoHeroi(props: TextInputProps) {
  const corDoPainel = useContext(CorDoHeroi);
  return (
    <TextInput
      placeholderTextColor="rgba(14,23,38,0.45)"
      {...props}
      onFocus={(e) => {
        props.onFocus?.(e);
        if (Keyboard.isVisible()) mostrarCampoFocado();
      }}
      style={[estilos.campo, estilos.campoHeroi, { color: corDoPainel }, props.style]}
    />
  );
}

/** Lista agrupada (superfície branca com linhas separadas por fio fino). */
export function Grupo({ children, titulo }: { children: ReactNode; titulo?: string }) {
  const tema = useTheme();
  const itens = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={{ gap: Spacing.two }}>
      {titulo ? (
        <ThemedText style={[estilos.cartaoTitulo, { paddingHorizontal: Spacing.one }]}>
          {titulo}
        </ThemedText>
      ) : null}
      <View style={[estilos.grupo, { backgroundColor: tema.backgroundElement }]}>
        {itens.map((item, i) => (
          <View key={i}>
            {i > 0 ? <View style={[estilos.divisor, { backgroundColor: tema.border }]} /> : null}
            {item}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Linha de lista: ícone colorido, título, detalhe opcional, valor à direita e seta.
 * Com `onPress`, abre mais detalhes (o padrão para "mais a um toque").
 */
export function Linha({
  icone,
  cor = 'primary',
  titulo,
  detalhe,
  valor,
  onPress,
  acessivel,
  seta = true,
}: {
  icone: SymbolViewProps['name'];
  cor?: ThemeColor;
  titulo: string;
  detalhe?: string;
  valor?: string;
  onPress?: () => void;
  acessivel?: string;
  /** Seta à direita quando a linha abre outra tela (padrão); desligue para ações na própria linha */
  seta?: boolean;
}) {
  const tema = useTheme();
  const conteudo = (
    <>
      <View style={[estilos.linhaIcone, { backgroundColor: tema[cor] }]}>
        <SymbolView name={icone} size={18} tintColor="#FFFFFF" />
      </View>
      <View style={estilos.linhaTexto}>
        <ThemedText>{titulo}</ThemedText>
        {detalhe ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {detalhe}
          </ThemedText>
        ) : null}
      </View>
      {valor ? (
        <ThemedText themeColor="textSecondary" style={estilos.linhaValor}>
          {valor}
        </ThemedText>
      ) : null}
      {onPress && seta ? (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={20}
          tintColor={tema.textSecondary}
        />
      ) : null}
    </>
  );
  if (!onPress) return <View style={estilos.linha}>{conteudo}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={acessivel ?? [titulo, valor, detalhe].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.linha,
        pressed && { backgroundColor: tema.backgroundSelected },
      ]}>
      {conteudo}
    </Pressable>
  );
}

export function Vazio({ texto }: { texto: string }) {
  return (
    <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
      {texto}
    </ThemedText>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1 },
  brilho: { ...StyleSheet.absoluteFill, bottom: '35%' },
  pilha: { gap: Spacing.three },
  carga: { marginTop: Spacing.six, gap: Spacing.three },
  cargaTexto: { textAlign: 'center' },
  conteudo: {
    padding: Spacing.three,
    // a barra de abas já fica fora da área da tela; aqui só um respiro no fim
    paddingBottom: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  cabecalhoLinha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  cabecalho: { gap: Spacing.half, marginBottom: Spacing.one },
  botaoIcone: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontFamily: FonteTitulo, fontSize: 33, lineHeight: 40, letterSpacing: -0.3 },
  cartao: {
    borderRadius: Radius.medio,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cartaoTitulo: { fontSize: 17, lineHeight: 22, fontWeight: 600 },
  heroi: {
    borderRadius: Radius.grande,
    padding: Spacing.four,
    gap: Spacing.three,
    overflow: 'hidden',
  },
  heroiLuz: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -110,
    right: -70,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  heroiLuzMenor: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    bottom: -70,
    left: -40,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  heroiValor: {
    fontFamily: FonteTitulo,
    fontSize: 50,
    lineHeight: 58,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  heroiComplemento: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: 0,
  },
  heroiRotulos: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  heroiRotulo: { fontSize: 15, lineHeight: 20, fontWeight: 600, flexShrink: 1 },
  heroiTrilho: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  heroiNivel: { height: '100%', borderRadius: 5, backgroundColor: '#FFFFFF' },
  campoHeroi: {
    flex: 1,
    borderWidth: 0,
    backgroundColor: '#FFFFFF',
    fontSize: 18,
    fontWeight: '500',
  },
  grupo: { borderRadius: Radius.medio, overflow: 'hidden' },
  divisor: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  linhaIcone: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linhaTexto: { flex: 1, gap: 1 },
  linhaValor: { fontVariant: ['tabular-nums'] },
  cartaoCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  botao: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pequeno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCompacto: { minHeight: 44, paddingHorizontal: Spacing.two },
  botaoTexto: { fontSize: 16, lineHeight: 21, fontWeight: 600 },
  botaoTextoCompacto: { fontSize: 14, lineHeight: 19 },
  campo: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.pequeno,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  destaque: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: 700,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  trilho: { height: 8, borderRadius: 4, overflow: 'hidden' },
  preenchido: { height: '100%', borderRadius: 4 },
  segmentos: { flexDirection: 'row', borderRadius: Radius.pequeno, padding: 3 },
  segmento: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pequeno - 3,
  },
});
