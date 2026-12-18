import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarHora } from '@/lib/datas';
import { formatarInteiro } from '@/lib/numeros';

import { apagarRefeicao, rotuloTipo, type Item, type Refeicao } from './dados';
import { ModalItem } from './modal-item';

export function ListaRefeicoes({
  refeicoes,
  onMudou,
}: {
  refeicoes: Refeicao[];
  onMudou: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [editando, setEditando] = useState<{ item: Item; ultimo: boolean } | null>(null);

  function confirmarApagar(r: Refeicao) {
    Alert.alert(
      'Apagar refeição?',
      `${rotuloTipo(r.tipo)} das ${formatarHora(r.data_hora)} com ${r.itens.length} ${
        r.itens.length === 1 ? 'item' : 'itens'
      }.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            apagarRefeicao(db, r.id)
              .then(onMudou)
              .catch(() => Alert.alert('Não deu para apagar', 'Tente de novo.'));
          },
        },
      ]
    );
  }

  return (
    <Cartao titulo="Refeições de hoje">
      {refeicoes.length === 0 ? (
        <Vazio texto="Nada registrado hoje." />
      ) : (
        <View style={estilos.lista}>
          <ThemedText type="small" themeColor="textSecondary">
            Toque num item para corrigir ou apagar.
          </ThemedText>
          {refeicoes.map((r, i) => (
            <View
              key={r.id}
              style={[
                estilos.refeicao,
                i > 0 && {
                  borderTopColor: tema.border,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  paddingTop: Spacing.three,
                },
              ]}>
              <View style={estilos.cabecalho}>
                <View style={estilos.flex}>
                  <ThemedText type="smallBold">
                    {rotuloTipo(r.tipo)} · {formatarHora(r.data_hora)}
                  </ThemedText>
                  <ThemedText type="small" themeColor="comida">
                    {formatarInteiro(r.total.kcal)} kcal
                  </ThemedText>
                </View>
                <Botao
                  rotulo="Apagar"
                  variante="texto"
                  cor="perigo"
                  compacto
                  onPress={() => confirmarApagar(r)}
                />
              </View>
              {r.itens.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.nome}, ${item.quantidade}, ${formatarInteiro(item.kcal)} kcal. Toque para editar`}
                  onPress={() => setEditando({ item, ultimo: r.itens.length === 1 })}
                  style={({ pressed }) => [estilos.item, { opacity: pressed ? 0.6 : 1 }]}>
                  <View style={estilos.flex}>
                    <ThemedText type="small">{item.nome}</ThemedText>
                    {item.quantidade ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {item.quantidade}
                      </ThemedText>
                    ) : null}
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">
                    {formatarInteiro(item.kcal)} kcal
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      )}

      {editando ? (
        <ModalItem
          key={editando.item.id}
          item={editando.item}
          ultimoDaRefeicao={editando.ultimo}
          onFechar={() => setEditando(null)}
          onMudou={onMudou}
        />
      ) : null}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: Spacing.three },
  refeicao: { gap: Spacing.one },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 48,
    paddingVertical: Spacing.one,
  },
  flex: { flex: 1 },
});
