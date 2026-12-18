import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { ItemEdicao } from './item-edicao';

type CampoNumero = 'kcal' | 'proteina_g' | 'carbo_g' | 'gordura_g';

const NUMEROS: { chave: CampoNumero; rotulo: string }[][] = [
  [
    { chave: 'kcal', rotulo: 'Calorias (kcal)' },
    { chave: 'proteina_g', rotulo: 'Proteína (g)' },
  ],
  [
    { chave: 'carbo_g', rotulo: 'Carboidrato (g)' },
    { chave: 'gordura_g', rotulo: 'Gordura (g)' },
  ],
];

/** Campos de um alimento: nome, quantidade, kcal e macros. */
export function EditorItem({
  item,
  onChange,
  onRemover,
  mostrarFrequente = true,
  emCaixa = true,
}: {
  item: ItemEdicao;
  onChange: (item: ItemEdicao) => void;
  onRemover?: () => void;
  mostrarFrequente?: boolean;
  emCaixa?: boolean;
}) {
  const tema = useTheme();
  const nomeAcessivel = item.nome.trim() || 'item sem nome';

  return (
    <View
      style={[
        estilos.caixa,
        emCaixa && { borderWidth: 1, borderColor: tema.border, padding: Spacing.three },
      ]}>
      <Campo
        rotulo="Alimento"
        placeholder="Ex.: Arroz branco"
        value={item.nome}
        onChangeText={(nome) => onChange({ ...item, nome })}
        maxLength={80}
      />
      <Campo
        rotulo="Quantidade"
        placeholder="Ex.: 4 colheres de sopa (100 g)"
        value={item.quantidade}
        onChangeText={(quantidade) => onChange({ ...item, quantidade })}
        maxLength={80}
      />
      {NUMEROS.map((linha, i) => (
        <View key={i} style={estilos.linha}>
          {linha.map((c) => (
            <Campo
              key={c.chave}
              rotulo={c.rotulo}
              accessibilityLabel={`${c.rotulo} de ${nomeAcessivel}`}
              placeholder="0"
              value={item[c.chave]}
              onChangeText={(t) => onChange({ ...item, [c.chave]: t })}
              keyboardType="decimal-pad"
              maxLength={7}
              style={estilos.flex}
            />
          ))}
        </View>
      ))}

      {mostrarFrequente || onRemover ? (
        <View style={estilos.acoes}>
          {mostrarFrequente ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.frequente }}
              accessibilityLabel={`Salvar ${nomeAcessivel} como frequente`}
              onPress={() => onChange({ ...item, frequente: !item.frequente })}
              style={({ pressed }) => [estilos.estrela, { opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText
                style={estilos.icone}
                themeColor={item.frequente ? 'comida' : 'textSecondary'}>
                {item.frequente ? '★' : '☆'}
              </ThemedText>
              <ThemedText type="small" themeColor={item.frequente ? 'comida' : 'textSecondary'}>
                {item.frequente ? 'Vai para frequentes' : 'Salvar como frequente'}
              </ThemedText>
            </Pressable>
          ) : (
            <View />
          )}
          {onRemover ? (
            <Botao rotulo="Remover" variante="texto" cor="perigo" compacto onPress={onRemover} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { gap: Spacing.two, borderRadius: Radius.pequeno },
  linha: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  acoes: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estrela: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    paddingRight: Spacing.two,
  },
  icone: { fontSize: 20, lineHeight: 24 },
});
