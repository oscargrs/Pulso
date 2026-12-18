import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import { NOME_TIPO, type TipoDado } from './health-connect';

/** Texto para quando o tipo está liberado mas o Health Connect não tem nada no período. */
export const DICA_SINCRONIZAR =
  'Nenhum dado ainda. No app da pulseira (Mi Fitness ou Zepp Life), ligue a sincronização com o Health Connect.';

export function SemHealthConnect() {
  return (
    <Cartao titulo="Health Connect não encontrado">
      <ThemedText type="small">
        Este celular não tem o Health Connect. Ele já vem no Android 14 ou mais novo. Em versões
        anteriores, instale o app Health Connect pela Play Store.
      </ThemedText>
    </Cartao>
  );
}

export function AtualizarHealthConnect({ onAbrirLoja }: { onAbrirLoja: () => void }) {
  return (
    <Cartao titulo="Atualize o Health Connect">
      <ThemedText type="small">
        A versão do Health Connect deste celular é antiga. Atualize pela Play Store e volte aqui.
      </ThemedText>
      <Botao rotulo="Abrir na Play Store" onPress={onAbrirLoja} />
    </Cartao>
  );
}

export function ConectarHealthConnect({
  onConectar,
  onAbrir,
}: {
  onConectar: () => void;
  onAbrir: () => void;
}) {
  return (
    <Cartao titulo="Conectar">
      <ThemedText type="small">
        O Pulso lê passos, sono, batimentos e exercícios que o app da pulseira (Mi Fitness ou Zepp
        Life) e o Strava mandam para o Health Connect. Os dados ficam só no celular.
      </ThemedText>
      <Botao rotulo="Conectar ao Health Connect" onPress={onConectar} />
      <View style={estilos.secundario}>
        <ThemedText type="small" themeColor="textSecondary">
          A pulseira ainda não aparece lá? Ligue o app dela no Health Connect.
        </ThemedText>
        <Botao rotulo="Abrir Health Connect" variante="texto" onPress={onAbrir} />
      </View>
    </Cartao>
  );
}

/** Cartão de um tipo que o usuário ainda não liberou. */
export function CartaoSemPermissao({
  titulo,
  tipo,
  onLiberar,
}: {
  titulo: string;
  tipo: TipoDado;
  onLiberar: () => void;
}) {
  return (
    <Cartao titulo={titulo}>
      <NotaPermissao tipo={tipo} onLiberar={onLiberar} />
    </Cartao>
  );
}

/** Aviso curto dentro de um cartão, para um tipo não liberado. */
export function NotaPermissao({ tipo, onLiberar }: { tipo: TipoDado; onLiberar: () => void }) {
  return (
    <View style={estilos.nota}>
      <ThemedText type="small" themeColor="textSecondary" style={estilos.flex}>
        Acesso a {NOME_TIPO[tipo].toLowerCase()} não liberado.
      </ThemedText>
      <Botao rotulo="Liberar" variante="texto" compacto onPress={onLiberar} />
    </View>
  );
}

export function ErroLeitura({ titulo, oQue }: { titulo: string; oQue: string }) {
  return (
    <Cartao titulo={titulo}>
      <Vazio texto={`Não deu para ler ${oQue} agora. Tente de novo daqui a pouco.`} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  secundario: { gap: Spacing.one },
  nota: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
