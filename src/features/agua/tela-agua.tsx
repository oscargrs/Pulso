import { useCallback, useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Botao, Campo, Cartao, Destaque, Tela, Vazio } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buscarPerfil } from '@/db/perfil';
import { useTheme } from '@/hooks/use-theme';
import { chaveDia, formatarHora } from '@/lib/datas';
import { formatarInteiro, formatarMl, lerNumero } from '@/lib/numeros';

import {
  adicionarAgua,
  adicionarRecipiente,
  apagarRecipiente,
  apagarRegistroAgua,
  listarRecipientes,
  mediaPorDiaDaSemana,
  registrosDoDia,
  totaisUltimosDias,
  type MediaDiaSemana,
  type Recipiente,
  type RegistroAgua,
  type TotalDia,
} from './dados';
import { DiasSemanaAgua } from './dias-semana-agua';
import { HistoricoAgua, type Periodo } from './historico-agua';
import { LembretesAguaCartao } from './lembretes-agua-cartao';
import { RecipientesAgua } from './recipientes-agua';

const LIMITE_ML = 5000;

export default function TelaAgua() {
  const db = useSQLiteContext();
  const tema = useTheme();

  const [carregando, setCarregando] = useState(true);
  const [meta, setMeta] = useState(2000);
  const [registros, setRegistros] = useState<RegistroAgua[]>([]);
  const [recipientes, setRecipientes] = useState<Recipiente[]>([]);
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [totais, setTotais] = useState<TotalDia[]>([]);
  const [medias, setMedias] = useState<MediaDiaSemana[]>([]);
  const [livre, setLivre] = useState('');

  const carregar = useCallback(
    async (p: Periodo) => {
      const [perfil, regs, recs, tots, meds] = await Promise.all([
        buscarPerfil(db),
        registrosDoDia(db, chaveDia()),
        listarRecipientes(db),
        totaisUltimosDias(db, p === 'semana' ? 7 : 30),
        mediaPorDiaDaSemana(db, 8),
      ]);
      setMeta(perfil.meta_agua_ml);
      setRegistros(regs);
      setRecipientes(recs);
      setTotais(tots);
      setMedias(meds);
      setCarregando(false);
    },
    [db]
  );

  useFocusEffect(
    useCallback(() => {
      void carregar(periodo);
    }, [carregar, periodo])
  );

  const total = registros.reduce((s, r) => s + r.ml, 0);
  const falta = Math.max(0, meta - total);

  async function adicionar(ml: number) {
    await adicionarAgua(db, ml);
    await carregar(periodo);
  }

  const valorLivre = lerNumero(livre);
  const livreValido = valorLivre !== null && valorLivre > 0 && valorLivre <= LIMITE_ML;

  async function adicionarLivre() {
    if (!livreValido || valorLivre === null) return;
    Keyboard.dismiss();
    await adicionar(valorLivre);
    setLivre('');
  }

  function confirmarApagar(r: RegistroAgua) {
    Alert.alert('Apagar registro?', `${formatarMl(r.ml)} às ${formatarHora(r.data_hora)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          await apagarRegistroAgua(db, r.id);
          await carregar(periodo);
        },
      },
    ]);
  }

  return (
    <Tela titulo="Água" subtitulo={`Meta diária: ${formatarMl(meta)}`} carregando={carregando}>
      <Cartao titulo="Hoje">
        <View style={estilos.resumo}>
          <Destaque valor={formatarMl(total)} rotulo={`de ${formatarMl(meta)}`} cor="agua" />
          <ThemedText type="small" themeColor={falta === 0 ? 'sucesso' : 'textSecondary'}>
            {falta === 0 ? 'Meta batida!' : `Faltam ${formatarMl(falta)}`}
          </ThemedText>
        </View>
        <BarraProgresso fracao={meta > 0 ? total / meta : 0} cor="agua" />

        {recipientes.length > 0 ? (
          <View style={estilos.grade}>
            {recipientes.map((r) => (
              <Botao
                key={r.id}
                rotulo={`${r.nome} · ${formatarInteiro(r.ml)} ml`}
                cor="agua"
                variante="secundario"
                style={estilos.recipiente}
                onPress={() => void adicionar(r.ml)}
              />
            ))}
          </View>
        ) : null}

        <View style={estilos.livre}>
          <Campo
            placeholder="Outra quantidade (ml)"
            accessibilityLabel="Quantidade em ml"
            value={livre}
            onChangeText={setLivre}
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="done"
            onSubmitEditing={adicionarLivre}
            style={estilos.flex}
          />
          <Botao rotulo="Adicionar" cor="agua" desabilitado={!livreValido} onPress={adicionarLivre} />
        </View>
      </Cartao>

      <Cartao titulo="Registros de hoje">
        {registros.length === 0 ? (
          <Vazio texto="Nada registrado hoje." />
        ) : (
          <View>
            {registros.map((r, i) => (
              <View
                key={r.id}
                style={[
                  estilos.registro,
                  i > 0 && { borderTopColor: tema.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}>
                <ThemedText themeColor="textSecondary" style={estilos.hora}>
                  {formatarHora(r.data_hora)}
                </ThemedText>
                <ThemedText style={estilos.flex}>{formatarMl(r.ml)}</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Apagar ${formatarMl(r.ml)} das ${formatarHora(r.data_hora)}`}
                  onPress={() => confirmarApagar(r)}
                  style={({ pressed }) => [estilos.apagar, { opacity: pressed ? 0.6 : 1 }]}>
                  <ThemedText type="smallBold" themeColor="perigo">
                    Apagar
                  </ThemedText>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Cartao>

      <HistoricoAgua periodo={periodo} onPeriodo={setPeriodo} totais={totais} meta={meta} />

      <DiasSemanaAgua medias={medias} />

      <RecipientesAgua
        recipientes={recipientes}
        onAdicionar={async (nome, ml) => {
          await adicionarRecipiente(db, nome, ml);
          await carregar(periodo);
        }}
        onApagar={async (id) => {
          await apagarRecipiente(db, id);
          await carregar(periodo);
        }}
      />

      <LembretesAguaCartao />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  resumo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  recipiente: { flexGrow: 1, flexBasis: '45%' },
  livre: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' },
  registro: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: Spacing.three },
  hora: { width: 52 },
  apagar: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: Spacing.two },
});
