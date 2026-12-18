import { router, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao } from '@/components/ui';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { textoSequencia, type IdMeta, type Sequencia } from './sequencias';

const COR: Record<IdMeta, ThemeColor> = {
  agua: 'agua',
  comida: 'comida',
  peso: 'peso',
  passos: 'primary',
  exercicio: 'sucesso',
};

const DESTINO: Record<IdMeta, Href> = {
  agua: '/agua',
  comida: '/comida',
  peso: '/peso',
  passos: '/saude',
  exercicio: '/saude',
};

/** Uma bolinha por período: cheia = meta cumprida; tracejada = hoje, ainda dá tempo. */
function Bolinhas({
  ultimos,
  cor,
  feitoAgora,
}: {
  ultimos: boolean[];
  cor: string;
  feitoAgora: boolean;
}) {
  const tema = useTheme();
  return (
    <View style={estilos.bolinhas}>
      {ultimos.map((ok, i) => {
        const atual = i === ultimos.length - 1;
        return (
          <View
            key={i}
            style={[
              estilos.bolinha,
              ok
                ? { backgroundColor: cor, borderColor: cor }
                : {
                    borderColor: atual && !feitoAgora ? cor : tema.backgroundSelected,
                    borderStyle: atual && !feitoAgora ? 'dashed' : 'solid',
                    backgroundColor: atual ? 'transparent' : tema.backgroundSelected,
                  },
            ]}
          />
        );
      })}
    </View>
  );
}

function Linha({ s }: { s: Sequencia }) {
  const tema = useTheme();
  const cor = tema[COR[s.id]];
  const resumo = s.nunca
    ? 'Comece hoje'
    : s.atual === 0
      ? 'Recomece hoje'
      : textoSequencia(s.atual, s.unidade);
  const recorde =
    s.recorde > s.atual
      ? `Recorde: ${textoSequencia(s.recorde, s.unidade).replace(/ seguid[ao]s?$/, '')}`
      : s.atual >= 2
        ? 'Seu recorde!'
        : null;

  return (
    <Pressable
      onPress={() => router.navigate(DESTINO[s.id])}
      accessibilityRole="button"
      accessibilityLabel={`${s.nome}: ${resumo}. ${s.situacao}.${recorde ? ` ${recorde.replace(/!$/, '')}.` : ''} ${s.unidade === 'dia' ? 'Últimos 7 dias' : 'Últimas 7 semanas'}: ${s.ultimos.filter(Boolean).length} com a meta cumprida.`}
      style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.6 }]}>
      <View style={estilos.topo}>
        <ThemedText type="smallBold" style={{ color: cor }}>
          {s.nome}
        </ThemedText>
        <View style={estilos.contador}>
          {s.atual > 0 ? (
            <SymbolView
              name={{ ios: 'flame.fill', android: 'local_fire_department' }}
              size={18}
              tintColor={s.feitoAgora ? cor : tema.textSecondary}
            />
          ) : null}
          <ThemedText type="smallBold">{resumo}</ThemedText>
        </View>
      </View>
      <View style={estilos.topo}>
        <Bolinhas ultimos={s.ultimos} cor={cor} feitoAgora={s.feitoAgora} />
        {recorde ? (
          <ThemedText type="small" themeColor="textSecondary">
            {recorde}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {s.situacao}
      </ThemedText>
    </Pressable>
  );
}

/**
 * Sequências de cada meta. As bolinhas mostram os últimos 7 dias (ou 7 semanas, no exercício),
 * terminando em hoje.
 */
export function CartaoSequencias({
  sequencias,
  titulo = 'Sequências',
}: {
  sequencias: Sequencia[];
  /** Some quando a tela já tem o mesmo título */
  titulo?: string;
}) {
  const tema = useTheme();
  return (
    <Cartao titulo={titulo || undefined}>
      {sequencias.map((s, i) => (
        <View
          key={s.id}
          style={
            i > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: tema.border,
              paddingTop: Spacing.three,
            }
          }>
          <Linha s={s} />
        </View>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { gap: Spacing.one },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  bolinhas: { flexDirection: 'row', gap: 6 },
  bolinha: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
});
