import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatarMl, lerNumero } from '@/lib/numeros';

import type { Recipiente } from './dados';

/** Seção recolhível para adicionar e remover recipientes */
export function RecipientesAgua({
  recipientes,
  onAdicionar,
  onApagar,
}: {
  recipientes: Recipiente[];
  onAdicionar: (nome: string, ml: number) => Promise<void>;
  onApagar: (id: number) => Promise<void>;
}) {
  const tema = useTheme();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [ml, setMl] = useState('');

  const valorMl = lerNumero(ml);
  const valido = nome.trim().length > 0 && valorMl !== null && valorMl > 0 && valorMl <= 5000;

  async function adicionar() {
    if (!valido || valorMl === null) return;
    await onAdicionar(nome, valorMl);
    setNome('');
    setMl('');
  }

  function confirmarApagar(r: Recipiente) {
    Alert.alert('Remover recipiente?', `${r.nome} · ${formatarMl(r.ml)}`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => void onApagar(r.id) },
    ]);
  }

  return (
    <Cartao
      titulo="Recipientes"
      acao={
        <Botao
          rotulo={aberto ? 'Fechar' : 'Editar'}
          variante="texto"
          cor="agua"
          compacto
          style={estilos.alvo}
          onPress={() => setAberto((a) => !a)}
        />
      }>
      {!aberto ? (
        <ThemedText type="small" themeColor="textSecondary">
          {recipientes.length === 0
            ? 'Nenhum recipiente. Toque em Editar para criar.'
            : recipientes.map((r) => `${r.nome} (${formatarMl(r.ml)})`).join(' · ')}
        </ThemedText>
      ) : (
        <>
          {recipientes.length === 0 ? (
            <Vazio texto="Nenhum recipiente ainda." />
          ) : (
            <View>
              {recipientes.map((r, i) => (
                <View
                  key={r.id}
                  style={[
                    estilos.item,
                    i > 0 && { borderTopColor: tema.border, borderTopWidth: StyleSheet.hairlineWidth },
                  ]}>
                  <ThemedText style={estilos.flex}>
                    {r.nome} · {formatarMl(r.ml)}
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${r.nome}`}
                    onPress={() => confirmarApagar(r)}
                    style={({ pressed }) => [estilos.remover, { opacity: pressed ? 0.6 : 1 }]}>
                    <ThemedText type="smallBold" themeColor="perigo">
                      Remover
                    </ThemedText>
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <View style={estilos.form}>
            <Campo
              rotulo="Nome"
              placeholder="Ex.: Caneca"
              value={nome}
              onChangeText={setNome}
              maxLength={30}
              style={estilos.flex}
            />
            <Campo
              rotulo="ml"
              placeholder="350"
              value={ml}
              onChangeText={setMl}
              keyboardType="number-pad"
              maxLength={4}
              style={estilos.campoMl}
            />
          </View>
          <Botao rotulo="Adicionar recipiente" cor="agua" desabilitado={!valido} onPress={adicionar} />
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  alvo: { minHeight: 44 },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: Spacing.two },
  remover: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: Spacing.two },
  form: { flexDirection: 'row', gap: Spacing.two },
  campoMl: { width: 96 },
});
