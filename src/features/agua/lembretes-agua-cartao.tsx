import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Segmentos } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import {
  aplicarLembreteAgua,
  CONFIG_PADRAO_AGUA,
  horariosDoLembrete,
  lerLembreteAgua,
  type ConfigLembreteAgua,
} from './lembretes-agua';

const hora = (h: number) => `${String(h).padStart(2, '0')}h`;

function SeletorHora({
  rotulo,
  valor,
  min,
  max,
  onChange,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  onChange: (h: number) => void;
}) {
  const tema = useTheme();
  const botao = (texto: string, delta: number, desabilitado: boolean, descricao: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={descricao}
      disabled={desabilitado}
      onPress={() => onChange(valor + delta)}
      style={({ pressed }) => [
        estilos.passo,
        { backgroundColor: tema.backgroundSelected, opacity: desabilitado ? 0.4 : pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="smallBold">{texto}</ThemedText>
    </Pressable>
  );
  return (
    <View style={estilos.seletor}>
      <ThemedText type="small" themeColor="textSecondary">
        {rotulo}
      </ThemedText>
      <View style={estilos.seletorLinha}>
        {botao('−', -1, valor <= min, `${rotulo}: uma hora antes`)}
        <ThemedText type="smallBold" style={estilos.horaTexto}>
          {hora(valor)}
        </ThemedText>
        {botao('+', 1, valor >= max, `${rotulo}: uma hora depois`)}
      </View>
    </View>
  );
}

export function LembretesAguaCartao() {
  const db = useSQLiteContext();
  const tema = useTheme();
  const [ativo, setAtivo] = useState(false);
  const [salvo, setSalvo] = useState<ConfigLembreteAgua>(CONFIG_PADRAO_AGUA);
  const [config, setConfig] = useState<ConfigLembreteAgua>(CONFIG_PADRAO_AGUA);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    lerLembreteAgua(db).then((l) => {
      if (!vivo) return;
      setAtivo(l.ativo);
      setSalvo(l.config);
      setConfig(l.config);
    });
    return () => {
      vivo = false;
    };
  }, [db]);

  const alterado =
    config.inicio !== salvo.inicio || config.fim !== salvo.fim || config.intervalo !== salvo.intervalo;

  async function aplicar(novoAtivo: boolean, novaConfig: ConfigLembreteAgua) {
    setOcupado(true);
    try {
      const ok = await aplicarLembreteAgua(db, novoAtivo, novaConfig);
      setSalvo(novaConfig);
      if (!ok) {
        setAtivo(false);
        Alert.alert(
          'Notificações bloqueadas',
          'Permita as notificações do app nas configurações do celular para receber os lembretes.'
        );
      } else {
        setAtivo(novoAtivo);
      }
    } catch {
      Alert.alert('Não deu certo', 'Não foi possível salvar os lembretes. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  const horarios = horariosDoLembrete(config);

  return (
    <Cartao
      titulo="Lembretes"
      acao={
        <Switch
          accessibilityLabel="Lembretes de água"
          value={ativo}
          disabled={ocupado}
          onValueChange={(v) => void aplicar(v, config)}
          trackColor={{ false: tema.backgroundSelected, true: tema.agua }}
          thumbColor={tema.backgroundElement}
        />
      }>
      {!ativo ? (
        <ThemedText type="small" themeColor="textSecondary">
          Ligue para receber avisos para beber água ao longo do dia.
        </ThemedText>
      ) : (
        <>
          <View style={estilos.linha}>
            <SeletorHora
              rotulo="Das"
              valor={config.inicio}
              min={0}
              max={config.fim}
              onChange={(h) => setConfig((c) => ({ ...c, inicio: h }))}
            />
            <SeletorHora
              rotulo="Até"
              valor={config.fim}
              min={config.inicio}
              max={23}
              onChange={(h) => setConfig((c) => ({ ...c, fim: h }))}
            />
          </View>
          <View style={estilos.seletor}>
            <ThemedText type="small" themeColor="textSecondary">
              A cada
            </ThemedText>
            <Segmentos<'1' | '2' | '3'>
              opcoes={[
                { valor: '1', rotulo: '1 hora' },
                { valor: '2', rotulo: '2 horas' },
                { valor: '3', rotulo: '3 horas' },
              ]}
              valor={String(config.intervalo) as '1' | '2' | '3'}
              onChange={(v) => setConfig((c) => ({ ...c, intervalo: Number(v) }))}
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {horarios.length} {horarios.length === 1 ? 'aviso' : 'avisos'} por dia:{' '}
            {horarios.map(hora).join(', ')}
          </ThemedText>
          {alterado ? (
            <Botao
              rotulo="Salvar horários"
              cor="agua"
              desabilitado={ocupado}
              onPress={() => void aplicar(true, config)}
            />
          ) : null}
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: Spacing.three },
  seletor: { flex: 1, gap: Spacing.one },
  seletorLinha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  passo: {
    width: 44,
    height: 44,
    borderRadius: Radius.pequeno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horaTexto: { minWidth: 40, textAlign: 'center' },
});
