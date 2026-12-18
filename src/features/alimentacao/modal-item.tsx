import { useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Botao } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { apagarItem, atualizarItem, salvarFrequente, type Item } from './dados';
import { EditorItem } from './editor-item';
import { paraEdicao, validarItem, type ItemEdicao } from './item-edicao';

/** Edição de um item já salvo. Renderize com `key={item.id}` para reiniciar o formulário. */
export function ModalItem({
  item,
  ultimoDaRefeicao,
  onFechar,
  onMudou,
}: {
  item: Item;
  ultimoDaRefeicao: boolean;
  onFechar: () => void;
  onMudou: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const [edicao, setEdicao] = useState<ItemEdicao>(() => paraEdicao(item));
  const [ocupado, setOcupado] = useState(false);

  async function salvar() {
    const r = validarItem(edicao);
    if (typeof r === 'string') {
      Alert.alert('Confira o item', r);
      return;
    }
    Keyboard.dismiss();
    setOcupado(true);
    try {
      await atualizarItem(db, item.id, r);
      if (edicao.frequente) await salvarFrequente(db, r);
      await onMudou();
      onFechar();
    } catch {
      Alert.alert('Não deu para salvar', 'Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  function apagar() {
    Alert.alert(
      'Apagar item?',
      ultimoDaRefeicao
        ? `"${item.nome}" é o único item. A refeição também será apagada.`
        : `"${item.nome}" sai desta refeição.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            setOcupado(true);
            apagarItem(db, item.id)
              .then(onMudou)
              .then(onFechar)
              .catch(() => Alert.alert('Não deu para apagar', 'Tente de novo.'))
              .finally(() => setOcupado(false));
          },
        },
      ]
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onFechar} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={estilos.fundo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar"
          onPress={onFechar}
          style={estilos.veu}
        />
        <View
          style={[
            estilos.folha,
            {
              backgroundColor: tema.backgroundElement,
              borderColor: tema.border,
              paddingBottom: Math.max(insets.bottom, Spacing.three),
            },
          ]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={estilos.conteudo}>
            <ThemedText type="smallBold">Editar item</ThemedText>
            <EditorItem item={edicao} onChange={setEdicao} emCaixa={false} />
            <View style={estilos.botoes}>
              <Botao
                rotulo="Cancelar"
                variante="secundario"
                onPress={onFechar}
                style={estilos.flex}
              />
              <Botao
                rotulo="Salvar"
                cor="comida"
                desabilitado={ocupado}
                onPress={() => void salvar()}
                style={estilos.flex}
              />
            </View>
            <Botao
              rotulo="Apagar item"
              variante="texto"
              cor="perigo"
              desabilitado={ocupado}
              onPress={apagar}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'flex-end' },
  // véu escuro igual nos dois temas (padrão de folha modal)
  veu: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  folha: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius.grande,
    borderTopRightRadius: Radius.grande,
    borderWidth: StyleSheet.hairlineWidth,
  },
  conteudo: { padding: Spacing.three, gap: Spacing.three },
  botoes: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
