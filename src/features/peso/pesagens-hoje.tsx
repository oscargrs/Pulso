import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarHora } from '@/lib/datas';

import type { Pesagem } from './dados';
import { formatarKg } from './formato';

export function PesagensHoje({
  pesagens,
  onApagar,
}: {
  pesagens: Pesagem[];
  onApagar: (id: number) => Promise<void>;
}) {
  const tema = useTheme();
  const kgs = pesagens.map((p) => p.kg);
  const oscilacao = pesagens.length > 1 ? Math.max(...kgs) - Math.min(...kgs) : null;

  function confirmar(p: Pesagem) {
    Alert.alert(
      'Apagar pesagem?',
      `${formatarKg(p.kg)} às ${formatarHora(p.data_hora)}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            onApagar(p.id).catch(() => Alert.alert('Não deu para apagar', 'Tente de novo.'));
          },
        },
      ]
    );
  }

  return (
    <Cartao titulo="Pesagens de hoje">
      {pesagens.length === 0 ? (
        <Vazio texto="Nenhuma pesagem hoje." />
      ) : (
        <View>
          {pesagens.map((p, i) => (
            <View
              key={p.id}
              style={[
                estilos.linha,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tema.border },
              ]}>
              <ThemedText themeColor="textSecondary" style={estilos.hora}>
                {formatarHora(p.data_hora)}
              </ThemedText>
              <ThemedText type="smallBold" style={estilos.kg}>
                {formatarKg(p.kg)}
                {i === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {'  '}usada na evolução
                  </ThemedText>
                ) : null}
              </ThemedText>
              <Botao
                rotulo="Apagar"
                variante="texto"
                cor="perigo"
                compacto
                style={estilos.apagar}
                onPress={() => confirmar(p)}
              />
            </View>
          ))}
        </View>
      )}
      {oscilacao !== null ? (
        <ThemedText type="small" themeColor="textSecondary">
          Oscilação hoje: {formatarKg(oscilacao)} entre a menor e a maior pesagem.
        </ThemedText>
      ) : null}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 48 },
  hora: { width: 52 },
  kg: { flex: 1 },
  apagar: { minHeight: 44, minWidth: 44 },
});
