import { useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Carregando } from '@/components/carregando';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { criarRefeicao, salvarFrequente, TIPOS_REFEICAO, type TipoRefeicao } from './dados';
import { ErroGemini, estimarRefeicao, type Estimativa } from './gemini';
import { itemVazio, paraEdicao, validarItens, type ItemEdicao } from './item-edicao';
import { RevisaoRefeicao } from './revisao-refeicao';

type Revisao = {
  itens: ItemEdicao[];
  confianca: Estimativa['confianca'] | null;
  observacao: string;
};

/** Pílulas para escolher o tipo de refeição */
export function PilulasTipo({
  valor,
  onChange,
}: {
  valor: TipoRefeicao;
  onChange: (t: TipoRefeicao) => void;
}) {
  const tema = useTheme();
  return (
    <View style={estilos.pilulas} accessibilityRole="radiogroup">
      {TIPOS_REFEICAO.map((t) => {
        const ativo = t.valor === valor;
        return (
          <Pressable
            key={t.valor}
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo, checked: ativo }}
            onPress={() => onChange(t.valor)}
            style={({ pressed }) => [
              estilos.pilula,
              {
                backgroundColor: ativo ? tema.comida : tema.backgroundSelected,
                opacity: pressed ? 0.75 : 1,
              },
            ]}>
            <ThemedText
              type="small"
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={t.rotulo}
              style={{ color: ativo ? tema.onPrimary : tema.text }}>
              {t.valor === 'cafe' ? 'Café' : t.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CartaoRegistrar({
  tipo,
  onTipo,
  onSalvo,
}: {
  tipo: TipoRefeicao;
  onTipo: (t: TipoRefeicao) => void;
  onSalvo: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [texto, setTexto] = useState('');
  const [estimando, setEstimando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [revisao, setRevisao] = useState<Revisao | null>(null);

  async function estimar() {
    const descricao = texto.trim();
    if (!descricao || estimando) return;
    Keyboard.dismiss();
    setEstimando(true);
    try {
      const r = await estimarRefeicao(db, descricao);
      if (r.itens.length === 0) {
        Alert.alert(
          'Nenhum alimento encontrado',
          r.observacao || 'Descreva o que você comeu, com quantidades se souber.'
        );
        return;
      }
      setRevisao({
        itens: r.itens.map(paraEdicao),
        confianca: r.confianca,
        observacao: r.observacao,
      });
    } catch (e) {
      mostrarErro(e);
    } finally {
      setEstimando(false);
    }
  }

  function adicionarManual() {
    Keyboard.dismiss();
    setRevisao({ itens: [itemVazio()], confianca: null, observacao: '' });
  }

  async function salvar() {
    if (!revisao || salvando) return;
    const r = validarItens(revisao.itens);
    if ('erro' in r) {
      Alert.alert('Confira os itens', r.erro);
      return;
    }
    Keyboard.dismiss();
    setSalvando(true);
    try {
      await criarRefeicao(db, {
        tipo,
        descricao: texto.trim() || r.itens.map((i) => i.nome).join(', '),
        origem: revisao.confianca ? 'ia' : 'manual',
        itens: r.itens,
      });
      for (let i = 0; i < r.itens.length; i++) {
        if (revisao.itens[i].frequente) await salvarFrequente(db, r.itens[i]);
      }
      setRevisao(null);
      setTexto('');
      await onSalvo();
    } catch {
      Alert.alert('Não deu para salvar', 'Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Cartao titulo="Registrar">
      <PilulasTipo valor={tipo} onChange={onTipo} />

      {revisao ? (
        <RevisaoRefeicao
          itens={revisao.itens}
          onItens={(itens) => setRevisao({ ...revisao, itens })}
          confianca={revisao.confianca}
          observacao={revisao.observacao}
          salvando={salvando}
          onSalvar={() => void salvar()}
          onCancelar={() => setRevisao(null)}
        />
      ) : (
        <>
          <View style={estilos.campoBloco}>
            <ThemedText type="small" themeColor="textSecondary">
              O que você comeu?
            </ThemedText>
            <TextInput
              accessibilityLabel="O que você comeu?"
              placeholder="2 ovos mexidos, 1 pão francês com manteiga, café com leite"
              placeholderTextColor={tema.textSecondary}
              value={texto}
              onChangeText={setTexto}
              multiline
              maxLength={600}
              editable={!estimando}
              style={[
                estilos.multilinha,
                { color: tema.text, borderColor: tema.border, backgroundColor: tema.background },
              ]}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Estimar com IA"
            accessibilityState={{ disabled: !texto.trim() || estimando, busy: estimando }}
            disabled={!texto.trim() || estimando}
            onPress={() => void estimar()}
            style={({ pressed }) => [
              estilos.botaoIa,
              {
                backgroundColor: tema.comida,
                opacity: !texto.trim() ? 0.4 : pressed ? 0.75 : 1,
              },
            ]}>
            {estimando ? <Carregando cor={tema.onPrimary} largura={56} /> : null}
            <ThemedText type="smallBold" style={{ color: tema.onPrimary }}>
              {estimando ? 'Estimando…' : 'Estimar com IA'}
            </ThemedText>
          </Pressable>
          <Botao
            rotulo="Adicionar manualmente"
            variante="texto"
            cor="comida"
            desabilitado={estimando}
            onPress={adicionarManual}
          />
        </>
      )}
    </Cartao>
  );
}

function mostrarErro(e: unknown) {
  if (!(e instanceof ErroGemini)) {
    Alert.alert('Não deu para estimar', 'Algo deu errado. Tente de novo ou adicione manualmente.');
    return;
  }
  const semChave = /cadastre sua chave/i.test(e.message);
  const pedeAjustes = /ajustes/i.test(e.message);
  Alert.alert(
    semChave ? 'Falta a chave do Gemini' : 'Não deu para estimar',
    e.message,
    pedeAjustes
      ? [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Abrir Ajustes', onPress: () => router.navigate('/ajustes') },
        ]
      : [{ text: 'OK' }]
  );
}

const estilos = StyleSheet.create({
  pilulas: { flexDirection: 'row', gap: Spacing.one },
  pilula: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: Spacing.half,
    borderRadius: Radius.grande,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campoBloco: { gap: Spacing.one },
  multilinha: {
    minHeight: 104,
    borderWidth: 1,
    borderRadius: Radius.pequeno,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  botaoIa: {
    minHeight: 48,
    borderRadius: Radius.pequeno,
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
});
