import { useCallback, useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import {
  Botao,
  BotaoHeroi,
  Campo,
  Cartao,
  Grupo,
  Heroi,
  Linha,
  NivelHeroi,
  NumeroHeroi,
  RotulosHeroi,
  Tela,
} from '@/components/ui';
import { useCarga } from '@/hooks/use-carga';
import { Spacing } from '@/constants/theme';
import { buscarPerfil } from '@/db/perfil';
import { chaveDia, formatarHora } from '@/lib/datas';
import { formatarInteiro, formatarMl, lerNumero } from '@/lib/numeros';

import {
  adicionarAgua,
  apagarRegistroAgua,
  listarRecipientes,
  registrosDoDia,
  type Recipiente,
  type RegistroAgua,
} from './dados';

const LIMITE_ML = 5000;

/**
 * Água: o painel azul com o total de hoje e os copos para anotar com um toque.
 * Histórico, copos e lembretes ficam a um toque, em telas próprias.
 */
export default function TelaAgua() {
  const db = useSQLiteContext();

  const [carregando, setCarregando] = useState(true);
  const [meta, setMeta] = useState(2000);
  const [registros, setRegistros] = useState<RegistroAgua[]>([]);
  const [recipientes, setRecipientes] = useState<Recipiente[]>([]);
  const [outra, setOutra] = useState(false);
  const [livre, setLivre] = useState('');

  const carregar = useCallback(async () => {
    const [perfil, regs, recs] = await Promise.all([
      buscarPerfil(db),
      registrosDoDia(db, chaveDia()),
      listarRecipientes(db),
    ]);
    setMeta(perfil.meta_agua_ml);
    setRegistros(regs);
    setRecipientes(recs);
    setCarregando(false);
  }, [db]);

  const carga = useCarga(carregar);

  const total = registros.reduce((s, r) => s + r.ml, 0);
  const falta = Math.max(0, meta - total);
  const fracao = meta > 0 ? Math.min(1, total / meta) : 0;

  async function adicionar(ml: number) {
    await adicionarAgua(db, ml);
    await carga.recarregar();
  }

  const valorLivre = lerNumero(livre);
  const livreValido = valorLivre !== null && valorLivre > 0 && valorLivre <= LIMITE_ML;

  async function adicionarLivre() {
    if (!livreValido || valorLivre === null) return;
    Keyboard.dismiss();
    await adicionar(valorLivre);
    setLivre('');
    setOutra(false);
  }

  function confirmarApagar(r: RegistroAgua) {
    Alert.alert('Apagar registro?', `${formatarMl(r.ml)} às ${formatarHora(r.data_hora)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          await apagarRegistroAgua(db, r.id);
          await carga.recarregar();
        },
      },
    ]);
  }

  return (
    <Tela titulo="Água" carregando={carregando} carga={carga}>
      <Heroi>
        <RotulosHeroi
          esquerda="Hoje"
          direita={falta === 0 ? 'Meta batida' : `Faltam ${formatarMl(falta)}`}
        />
        <NumeroHeroi valor={formatarMl(total)} complemento={`de ${formatarMl(meta)}`} />
        <NivelHeroi fracao={fracao} />
        <View style={estilos.grade}>
          {recipientes.map((r) => (
            <BotaoHeroi
              key={r.id}
              rotulo={`${formatarInteiro(r.ml)} ml`}
              acessivel={`Beber ${r.nome}, ${formatarInteiro(r.ml)} ml`}
              onPress={() => void adicionar(r.ml)}
              style={estilos.recipiente}
            />
          ))}
          <BotaoHeroi
            rotulo="Outra"
            acessivel="Outra quantidade"
            secundario
            onPress={() => setOutra((v) => !v)}
            style={estilos.recipiente}
          />
        </View>
      </Heroi>

      {outra ? (
        <Cartao>
          <View style={estilos.livre}>
            <Campo
              placeholder="Quantidade em ml"
              accessibilityLabel="Quantidade em ml"
              value={livre}
              onChangeText={setLivre}
              keyboardType="number-pad"
              maxLength={4}
              returnKeyType="done"
              onSubmitEditing={adicionarLivre}
              autoFocus
              style={estilos.flex}
            />
            <Botao rotulo="Adicionar" desabilitado={!livreValido} onPress={adicionarLivre} />
          </View>
        </Cartao>
      ) : null}

      {registros.length > 0 ? (
        <Grupo titulo="Anotado hoje">
          {registros.map((r) => (
            <Linha
              key={r.id}
              icone={{ ios: 'drop.fill', android: 'water_drop' }}
              cor="agua"
              titulo={formatarMl(r.ml)}
              valor={formatarHora(r.data_hora)}
              seta={false}
              acessivel={`${formatarMl(r.ml)} às ${formatarHora(r.data_hora)}. Toque para apagar.`}
              onPress={() => confirmarApagar(r)}
            />
          ))}
        </Grupo>
      ) : null}

      <Grupo>
        <Linha
          icone={{ ios: 'chart.bar.fill', android: 'bar_chart' }}
          titulo="Histórico"
          detalhe="Semana, mês e dias da semana"
          onPress={() => router.navigate('/detalhes/agua-historico')}
        />
        <Linha
          icone={{ ios: 'cup.and.saucer.fill', android: 'local_cafe' }}
          cor="agua"
          titulo="Copos e garrafas"
          detalhe="Os botões de quantidade lá de cima"
          valor={String(recipientes.length)}
          onPress={() => router.navigate('/detalhes/agua-recipientes')}
        />
        <Linha
          icone={{ ios: 'bell.fill', android: 'notifications' }}
          cor="comida"
          titulo="Lembretes"
          detalhe="Avisos para beber água ao longo do dia"
          onPress={() => router.navigate('/detalhes/agua-lembretes')}
        />
      </Grupo>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  recipiente: { flexGrow: 1, flexBasis: '30%' },
  livre: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' },
});
