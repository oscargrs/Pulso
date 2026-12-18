import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatarHora } from '@/lib/datas';
import { formatarDecimal, lerNumero } from '@/lib/numeros';

import { PESO_MAXIMO, PESO_MINIMO, type Pesagem } from './dados';
import { formatarKg, haQuantoTempo } from './formato';

export function CartaoRegistrar({
  ultima,
  onSalvar,
}: {
  ultima: Pesagem | null;
  onSalvar: (kg: number) => Promise<void>;
}) {
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    const kg = lerNumero(texto);
    if (kg === null || kg < PESO_MINIMO || kg > PESO_MAXIMO) {
      Alert.alert('Peso inválido', `Digite um peso entre ${PESO_MINIMO} e ${PESO_MAXIMO} kg.`);
      return;
    }
    setSalvando(true);
    try {
      await onSalvar(kg);
      setTexto('');
      Keyboard.dismiss();
    } catch {
      Alert.alert('Não deu para salvar', 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Cartao titulo="Registrar">
      <View style={estilos.linha}>
        <Campo
          style={estilos.campo}
          accessibilityLabel="Peso em quilos"
          placeholder={ultima ? formatarDecimal(ultima.kg) : 'Ex.: 72,4'}
          keyboardType="decimal-pad"
          value={texto}
          onChangeText={setTexto}
          onSubmitEditing={salvar}
          returnKeyType="done"
          maxLength={6}
        />
        <ThemedText themeColor="textSecondary">kg</ThemedText>
        <Botao
          rotulo="Salvar"
          cor="peso"
          onPress={salvar}
          desabilitado={salvando || texto.trim() === ''}
        />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {ultima
          ? `Última: ${formatarKg(ultima.kg)} às ${formatarHora(ultima.data_hora)}, ${haQuantoTempo(ultima.data_hora)}`
          : 'Nenhuma pesagem ainda. Pese-se ao acordar para começar.'}
      </ThemedText>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  campo: { flex: 1 },
});
