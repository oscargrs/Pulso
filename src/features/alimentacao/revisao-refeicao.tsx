import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatarDecimal, formatarInteiro } from '@/lib/numeros';

import { EditorItem } from './editor-item';
import type { Estimativa } from './gemini';
import { itemVazio, totalParcial, type ItemEdicao } from './item-edicao';

const ROTULO_CONFIANCA: Record<Estimativa['confianca'], string> = {
  alta: 'alta',
  media: 'média',
  baixa: 'baixa',
};

/** Conferência dos itens antes de salvar. A IA só estima; a pessoa confirma. */
export function RevisaoRefeicao({
  itens,
  onItens,
  confianca,
  observacao,
  salvando,
  onSalvar,
  onCancelar,
}: {
  itens: ItemEdicao[];
  onItens: (itens: ItemEdicao[]) => void;
  /** null quando o registro é manual */
  confianca: Estimativa['confianca'] | null;
  observacao: string;
  salvando: boolean;
  onSalvar: () => void;
  onCancelar: () => void;
}) {
  const total = totalParcial(itens);

  return (
    <View style={estilos.bloco}>
      <View style={estilos.cabecalho}>
        <ThemedText type="smallBold">
          {confianca ? 'Confira a estimativa' : 'Preencha os itens'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {confianca
            ? `Confiança ${ROTULO_CONFIANCA[confianca]}. Ajuste o que não estiver certo.`
            : 'Só o nome é obrigatório. Campos vazios contam como zero.'}
        </ThemedText>
        {observacao ? (
          <ThemedText type="small" themeColor="textSecondary">
            {observacao}
          </ThemedText>
        ) : null}
      </View>

      {itens.map((item, i) => (
        <EditorItem
          key={item.chave}
          item={item}
          onChange={(novo) => onItens(itens.map((x, j) => (j === i ? novo : x)))}
          onRemover={() => onItens(itens.filter((_, j) => j !== i))}
        />
      ))}

      <Botao
        rotulo="+ Item"
        variante="secundario"
        onPress={() => onItens([...itens, itemVazio()])}
      />

      <View style={estilos.total}>
        <ThemedText type="smallBold">Total: {formatarInteiro(total.kcal)} kcal</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          P {formatarDecimal(total.proteina_g)} g · C {formatarDecimal(total.carbo_g)} g · G{' '}
          {formatarDecimal(total.gordura_g)} g
        </ThemedText>
      </View>

      <View style={estilos.botoes}>
        <Botao rotulo="Cancelar" variante="secundario" onPress={onCancelar} style={estilos.flex} />
        <Botao
          rotulo={salvando ? 'Salvando…' : 'Salvar refeição'}
          cor="comida"
          desabilitado={salvando || itens.length === 0}
          onPress={onSalvar}
          style={estilos.flex}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { gap: Spacing.three },
  cabecalho: { gap: Spacing.one },
  total: { gap: Spacing.half },
  botoes: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
