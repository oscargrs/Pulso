import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { lerLembrete, salvarLembrete } from '@/db/lembretes';
import { useTheme } from '@/hooks/use-theme';
import { agendarDiaria, cancelarPorPrefixo, garantirPermissao } from '@/lib/notificacoes';

type ConfigLembrete = { hora: number; minuto: number };

const PADRAO: ConfigLembrete = { hora: 7, minuto: 0 };
const TIPO = 'peso';
const PREFIXO = 'peso-';
const pad = (n: number) => String(n).padStart(2, '0');

async function agendar(c: ConfigLembrete) {
  await cancelarPorPrefixo(PREFIXO);
  await agendarDiaria(
    'peso-diario',
    c.hora,
    c.minuto,
    'Hora de se pesar',
    'Suba na balança, de preferência sempre no mesmo horário.'
  );
}

/** Lembrete diário de pesagem; relê a configuração do banco a cada foco da tela. */
export function LembretePeso() {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [ativo, setAtivo] = useState(false);
  const [salvo, setSalvo] = useState<ConfigLembrete>(PADRAO);
  const [editando, setEditando] = useState<ConfigLembrete>(PADRAO);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const l = await lerLembrete<ConfigLembrete>(db, TIPO, PADRAO);
    setAtivo(l.ativo);
    setSalvo(l.config);
    setEditando(l.config);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar().catch(() => {});
    }, [carregar])
  );

  async function alternar(ligar: boolean) {
    setOcupado(true);
    try {
      if (ligar) {
        const permitido = await garantirPermissao();
        if (!permitido) {
          Alert.alert(
            'Notificações bloqueadas',
            'Para receber o lembrete, permita as notificações do app nas configurações do celular.'
          );
          return;
        }
        await agendar(editando);
      } else {
        await cancelarPorPrefixo(PREFIXO);
      }
      await salvarLembrete(db, TIPO, ligar, editando);
      setAtivo(ligar);
      setSalvo(editando);
    } catch {
      Alert.alert('Não deu para salvar o lembrete', 'Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  async function salvarHorario() {
    setOcupado(true);
    try {
      if (ativo) await agendar(editando);
      await salvarLembrete(db, TIPO, ativo, editando);
      setSalvo(editando);
    } catch {
      Alert.alert('Não deu para salvar o horário', 'Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  const mudou = editando.hora !== salvo.hora || editando.minuto !== salvo.minuto;
  const mudarHora = (d: number) => setEditando((c) => ({ ...c, hora: (c.hora + d + 24) % 24 }));
  const mudarMinuto = (d: number) =>
    setEditando((c) => ({ ...c, minuto: (c.minuto + d + 60) % 60 }));

  return (
    <Cartao titulo="Lembrete diário">
      <View style={estilos.linha}>
        <ThemedText style={{ flex: 1 }}>
          {ativo ? `Todo dia às ${pad(salvo.hora)}:${pad(salvo.minuto)}` : 'Desligado'}
        </ThemedText>
        <Switch
          accessibilityLabel="Lembrete diário de pesagem"
          value={ativo}
          disabled={ocupado}
          onValueChange={alternar}
          trackColor={{ false: tema.backgroundSelected, true: tema.peso }}
          thumbColor={tema.backgroundElement}
        />
      </View>
      <View style={estilos.horario}>
        <Ajuste
          rotulo="Hora"
          valor={pad(editando.hora)}
          onMenos={() => mudarHora(-1)}
          onMais={() => mudarHora(1)}
        />
        <ThemedText style={estilos.doisPontos}>:</ThemedText>
        <Ajuste
          rotulo="Minuto"
          valor={pad(editando.minuto)}
          onMenos={() => mudarMinuto(-5)}
          onMais={() => mudarMinuto(5)}
        />
      </View>
      {mudou ? (
        <Botao
          rotulo={ativo ? 'Salvar novo horário' : 'Salvar horário'}
          cor="peso"
          onPress={salvarHorario}
          desabilitado={ocupado}
        />
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        Pesar sempre no mesmo horário, de preferência ao acordar, deixa a evolução mais fiel.
      </ThemedText>
    </Cartao>
  );
}

function Ajuste({
  rotulo,
  valor,
  onMenos,
  onMais,
}: {
  rotulo: string;
  valor: string;
  onMenos: () => void;
  onMais: () => void;
}) {
  const tema = useTheme();
  const botao = (texto: string, acao: () => void, rotuloAcessivel: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotuloAcessivel}
      onPress={acao}
      style={({ pressed }) => [
        estilos.passo,
        { backgroundColor: tema.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="smallBold">{texto}</ThemedText>
    </Pressable>
  );
  return (
    <View style={estilos.ajuste} accessibilityLabel={`${rotulo}: ${valor}`}>
      {botao('−', onMenos, `Diminuir ${rotulo.toLowerCase()}`)}
      <ThemedText style={estilos.valor}>{valor}</ThemedText>
      {botao('+', onMais, `Aumentar ${rotulo.toLowerCase()}`)}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  horario: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  doisPontos: { fontSize: 24, lineHeight: 30, fontWeight: 700 },
  ajuste: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  passo: {
    width: 44,
    height: 44,
    borderRadius: Radius.pequeno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valor: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 700,
    minWidth: 36,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
