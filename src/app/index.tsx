import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BarraProgresso, Botao, Cartao, Destaque, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buscarPerfil } from '@/db/perfil';
import { adicionarAgua, totalAguaDoDia } from '@/features/agua/dados';
import { tendenciaSemanal, ultimaPesagem, type Pesagem } from '@/features/peso/dados';
import { chaveDia, DIAS_SEMANA_LONGOS, formatarHora } from '@/lib/datas';
import { formatarDecimal, formatarMl } from '@/lib/numeros';

type Resumo = {
  nome: string;
  aguaMl: number;
  metaAguaMl: number;
  pesagem: Pesagem | null;
  tendencia: number | null;
};

function saudacao(nome: string) {
  const h = new Date().getHours();
  const parte = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return nome ? `${parte}, ${nome}` : parte;
}

export default function TelaHoje() {
  const db = useSQLiteContext();
  const [resumo, setResumo] = useState<Resumo | null>(null);

  const carregar = useCallback(async () => {
    const [perfil, aguaMl, pesagem, tendencia] = await Promise.all([
      buscarPerfil(db),
      totalAguaDoDia(db, chaveDia()),
      ultimaPesagem(db),
      tendenciaSemanal(db),
    ]);
    setResumo({ nome: perfil.nome, aguaMl, metaAguaMl: perfil.meta_agua_ml, pesagem, tendencia });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const beber = async (ml: number) => {
    await adicionarAgua(db, ml);
    await carregar();
  };

  const hoje = new Date();
  const dataTexto = `${DIAS_SEMANA_LONGOS[hoje.getDay()]}, ${hoje.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  })}`;

  return (
    <Tela titulo={saudacao(resumo?.nome ?? '')} subtitulo={dataTexto} carregando={!resumo}>
      {resumo ? (
        <>
          <Cartao titulo="Água">
            <View style={estilos.linha}>
              <Destaque
                valor={formatarMl(resumo.aguaMl)}
                rotulo={`de ${formatarMl(resumo.metaAguaMl)}`}
                cor="agua"
              />
              <ThemedText type="small" themeColor="textSecondary">
                {resumo.aguaMl >= resumo.metaAguaMl
                  ? 'Meta batida'
                  : `Faltam ${formatarMl(resumo.metaAguaMl - resumo.aguaMl)}`}
              </ThemedText>
            </View>
            <BarraProgresso fracao={resumo.aguaMl / resumo.metaAguaMl} cor="agua" />
            <View style={estilos.botoes}>
              <Botao rotulo="+200 ml" variante="secundario" onPress={() => beber(200)} style={estilos.flex} />
              <Botao rotulo="+500 ml" variante="secundario" onPress={() => beber(500)} style={estilos.flex} />
              <Botao rotulo="Mais" cor="agua" onPress={() => router.navigate('/agua')} style={estilos.flex} />
            </View>
          </Cartao>

          <Cartao titulo="Peso">
            {resumo.pesagem ? (
              <View style={estilos.linha}>
                <Destaque
                  valor={`${formatarDecimal(resumo.pesagem.kg)} kg`}
                  rotulo={
                    resumo.pesagem.data_hora.startsWith(chaveDia())
                      ? `Hoje às ${formatarHora(resumo.pesagem.data_hora)}`
                      : 'Última pesagem'
                  }
                  cor="peso"
                />
                {resumo.tendencia !== null ? (
                  <ThemedText type="small" themeColor="textSecondary" style={estilos.direita}>
                    {resumo.tendencia > 0 ? '+' : ''}
                    {formatarDecimal(resumo.tendencia)} kg{'\n'}na semana
                  </ThemedText>
                ) : null}
              </View>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Nenhuma pesagem ainda.
              </ThemedText>
            )}
            <Botao rotulo="Registrar peso" cor="peso" onPress={() => router.navigate('/peso')} />
          </Cartao>
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  botoes: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  direita: { textAlign: 'right' },
});
