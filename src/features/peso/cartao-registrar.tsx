import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { BotaoHeroi, CampoHeroi, Heroi, NumeroHeroi, RotulosHeroi } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { chaveDia, formatarHora } from '@/lib/datas';
import { formatarDecimal, lerNumero } from '@/lib/numeros';

import { PESO_MAXIMO, PESO_MINIMO, type Pesagem } from './dados';
import { formatarVariacao, haQuantoTempo } from './formato';

/** "Hoje, 07:12", "Ontem, 10:00" ou "Há 4 dias" */
function quando(iso: string): string {
  if (iso.slice(0, 10) === chaveDia()) return `Hoje, ${formatarHora(iso)}`;
  const texto = haQuantoTempo(iso);
  const inicial = texto.charAt(0).toUpperCase() + texto.slice(1);
  return texto === 'ontem' ? `${inicial}, ${formatarHora(iso)}` : inicial;
}

/**
 * Painel azul do Peso: o último peso em destaque e o campo para registrar o de agora.
 */
export function HeroiPeso({
  ultima,
  tendencia,
  onSalvar,
  rotulo,
}: {
  ultima: Pesagem | null;
  /** Troca a data da última pesagem por um título (na tela Hoje: "Peso") */
  rotulo?: string;
  /** Variação da semana (kg), quando há dados */
  tendencia: number | null;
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
    <Heroi tom="peso">
      <RotulosHeroi
        esquerda={rotulo ?? (ultima ? quando(ultima.data_hora) : 'Nenhuma pesagem ainda')}
        direita={tendencia !== null ? `${formatarVariacao(tendencia)} na semana` : undefined}
      />
      {ultima ? (
        <NumeroHeroi valor={formatarDecimal(ultima.kg)} complemento="kg" />
      ) : (
        <NumeroHeroi valor="—" complemento="pese-se ao acordar" acessivel="Sem pesagem" />
      )}
      <View style={estilos.linha}>
        <CampoHeroi
          accessibilityLabel="Peso agora, em quilos"
          placeholder="Peso agora (kg)"
          keyboardType="decimal-pad"
          value={texto}
          onChangeText={setTexto}
          onSubmitEditing={salvar}
          returnKeyType="done"
          maxLength={6}
        />
        <BotaoHeroi
          rotulo="Salvar"
          onPress={salvar}
          style={[estilos.salvar, (salvando || texto.trim() === '') && { opacity: 0.5 }]}
        />
      </View>
    </Heroi>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.one },
  salvar: { paddingHorizontal: Spacing.four },
});
