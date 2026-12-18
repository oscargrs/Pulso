import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarInteiro } from '@/lib/numeros';

import {
  apagarFrequente,
  registrarFrequentes,
  rotuloTipo,
  type Frequente,
  type TipoRefeicao,
} from './dados';

/** Comidas frequentes: toque para escolher várias e registre de uma vez, sem IA. */
export function Frequentes({
  frequentes,
  tipo,
  onMudou,
}: {
  frequentes: Frequente[];
  tipo: TipoRefeicao;
  onMudou: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [salvando, setSalvando] = useState(false);

  if (frequentes.length === 0) return null;

  const escolhidos = frequentes.filter((f) => selecionados.has(f.id));
  const kcal = escolhidos.reduce((s, f) => s + f.kcal, 0);

  function alternar(id: number) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function perguntarRemover(f: Frequente) {
    Alert.alert('Remover dos frequentes?', `${f.nome}${f.quantidade ? ` · ${f.quantidade}` : ''}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => {
          apagarFrequente(db, f.id)
            .then(() => {
              setSelecionados((atual) => {
                const novo = new Set(atual);
                novo.delete(f.id);
                return novo;
              });
              return onMudou();
            })
            .catch(() => Alert.alert('Não deu para remover', 'Tente de novo.'));
        },
      },
    ]);
  }

  async function registrar() {
    if (escolhidos.length === 0 || salvando) return;
    setSalvando(true);
    try {
      await registrarFrequentes(db, tipo, escolhidos);
      setSelecionados(new Set());
      await onMudou();
    } catch {
      Alert.alert('Não deu para registrar', 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Cartao titulo="Frequentes">
      <ThemedText type="small" themeColor="textSecondary">
        Toque para escolher. Segure para remover da lista.
      </ThemedText>
      <View style={estilos.grade}>
        {frequentes.map((f) => {
          const ativo = selecionados.has(f.id);
          return (
            <Pressable
              key={f.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ativo }}
              accessibilityLabel={`${f.nome}, ${f.quantidade}, ${formatarInteiro(f.kcal)} kcal`}
              accessibilityHint="Segure para remover dos frequentes"
              onPress={() => alternar(f.id)}
              onLongPress={() => perguntarRemover(f)}
              style={({ pressed }) => [
                estilos.chip,
                {
                  borderColor: ativo ? tema.comida : tema.border,
                  backgroundColor: ativo ? tema.backgroundSelected : tema.background,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {ativo ? '✓ ' : ''}
                {f.nome}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {f.quantidade ? `${f.quantidade} · ` : ''}
                {formatarInteiro(f.kcal)} kcal
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      <Botao
        rotulo={
          escolhidos.length === 0
            ? 'Escolha um ou mais'
            : `Registrar ${escolhidos.length} em ${rotuloTipo(tipo)} · ${formatarInteiro(kcal)} kcal`
        }
        cor="comida"
        desabilitado={escolhidos.length === 0 || salvando}
        onPress={() => void registrar()}
      />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    minHeight: 52,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: Radius.pequeno,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
});
