/**
 * Componentes básicos compartilhados por todas as telas.
 * Use estes em vez de recriar estilos em cada módulo.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing, type ThemeColor } from '@/constants/theme';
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
      style={({ pressed }) => [estilos.botaoIcone, pressed && { backgroundColor: tema.backgroundElement }]}>
      <SymbolView name={icone} size={26} tintColor={tema.text} />
    </Pressable>
  );
}

/** Tela com rolagem, título e espaço para a barra de abas */
export function Tela({
  titulo,
  subtitulo,
  children,
  carregando,
  acao,
  voltar,
}: {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  carregando?: boolean;
  /** Botão à direita do título (ex.: abrir Ajustes) */
  acao?: ReactNode;
  /** Mostra o botão de voltar, para telas abertas por cima das abas */
  voltar?: boolean;
}) {
  const tema = useTheme();
  const rolagem = useRef<ScrollViewInstance>(null);
  const posicao = useRef(0);

  useEffect(() => {
    const rolar = () => {
      const campo = TextInput.State.currentlyFocusedInput();
      const teclado = Keyboard.metrics();
      if (!campo || !teclado || !rolagem.current) return;
      campo.measureInWindow((_x, y, _l, altura) => {
        const folga = Spacing.five;
        const excesso = y + altura + folga - teclado.screenY;
        if (excesso > 0) {
          rolagem.current?.scrollTo({ y: posicao.current + excesso, animated: true });
        }
      });
    };
    rolarAteCampoFocado = rolar;
    const inscricao = Keyboard.addListener('keyboardDidShow', () => setTimeout(rolar, 50));
    return () => {
      inscricao.remove();
      if (rolarAteCampoFocado === rolar) rolarAteCampoFocado = null;
    };
  }, []);

  return (
    <View style={[estilos.fundo, { backgroundColor: tema.background }]}>
      <SafeAreaView edges={['top']} style={estilos.fundo}>
        <ScrollView
          ref={rolagem}
          onScroll={(e) => {
            posicao.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={32}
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
            {acao}
          </View>
          {carregando ? <ActivityIndicator style={{ marginTop: Spacing.five }} /> : children}
        </ScrollView>
      </SafeAreaView>
    </View>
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
    <View
      style={[
        estilos.cartao,
        { backgroundColor: tema.backgroundElement, borderColor: tema.border },
        style,
      ]}>
      {titulo || acao ? (
        <View style={estilos.cartaoCabecalho}>
          {titulo ? <ThemedText type="smallBold">{titulo}</ThemedText> : <View />}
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
      <ThemedText type="smallBold" style={{ color: corTexto }}>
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
  opcoes: { valor: T; rotulo: string }[];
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
            style={[estilos.segmento, ativo && { backgroundColor: tema.backgroundElement }]}>
            <ThemedText type="small" themeColor={ativo ? 'text' : 'textSecondary'}>
              {o.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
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
  conteudo: {
    padding: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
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
  titulo: { fontSize: 28, lineHeight: 34, fontWeight: 700 },
  cartao: {
    borderRadius: Radius.medio,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cartaoCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  botao: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pequeno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCompacto: { minHeight: 44, paddingHorizontal: Spacing.two },
  campo: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.pequeno,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  destaque: { fontSize: 32, lineHeight: 38, fontWeight: 700 },
  trilho: { height: 10, borderRadius: 5, overflow: 'hidden' },
  preenchido: { height: '100%', borderRadius: 5 },
  segmentos: { flexDirection: 'row', borderRadius: Radius.pequeno, padding: 3 },
  segmento: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pequeno - 3,
  },
});
