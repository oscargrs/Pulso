import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Grupo, Linha, Tela } from '@/components/ui';
import { buscarPerfil } from '@/db/perfil';
import { formatarHora } from '@/lib/datas';

import { HeroiPeso } from './cartao-registrar';
import {
  adicionarPesagem,
  apagarPesagem,
  pesagensDoDia,
  tendenciaSemanal,
  ultimaPesagem,
  type Pesagem,
} from './dados';
import { formatarKg } from './formato';

type Estado = {
  ultima: Pesagem | null;
  hoje: Pesagem[];
  tendencia: number | null;
  metaKg: number | null;
};

/**
 * Peso: o painel azul com a última pesagem e o campo para registrar.
 * Evolução, resumo e lembrete ficam a um toque.
 */
export default function TelaPeso() {
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<Estado | null>(null);

  const carregar = useCallback(async () => {
    const [ultima, hoje, tendencia, perfil] = await Promise.all([
      ultimaPesagem(db),
      pesagensDoDia(db),
      tendenciaSemanal(db),
      buscarPerfil(db).catch(() => null),
    ]);
    setEstado({ ultima, hoje, tendencia, metaKg: perfil?.meta_peso_kg ?? null });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar().catch(() => {});
    }, [carregar])
  );

  async function salvar(kg: number) {
    await adicionarPesagem(db, kg);
    await carregar();
  }

  function confirmarApagar(p: Pesagem) {
    Alert.alert('Apagar pesagem?', `${formatarKg(p.kg)} às ${formatarHora(p.data_hora)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          apagarPesagem(db, p.id)
            .then(carregar)
            .catch(() => Alert.alert('Não deu para apagar', 'Tente de novo.'));
        },
      },
    ]);
  }

  const falta = estado?.ultima && estado.metaKg ? Math.abs(estado.ultima.kg - estado.metaKg) : null;

  return (
    <Tela titulo="Peso" carregando={!estado}>
      {estado ? (
        <>
          <HeroiPeso ultima={estado.ultima} tendencia={estado.tendencia} onSalvar={salvar} />

          {estado.hoje.length > 0 ? (
            <Grupo titulo="Pesagens de hoje">
              {estado.hoje.map((p, i) => (
                <Linha
                  key={p.id}
                  icone={{ ios: 'scalemass.fill', android: 'monitor_weight' }}
                  cor="peso"
                  titulo={formatarKg(p.kg)}
                  detalhe={i === 0 && estado.hoje.length > 1 ? 'Usada na evolução' : undefined}
                  valor={formatarHora(p.data_hora)}
                  seta={false}
                  acessivel={`${formatarKg(p.kg)} às ${formatarHora(p.data_hora)}. Toque para apagar.`}
                  onPress={() => confirmarApagar(p)}
                />
              ))}
            </Grupo>
          ) : null}

          <Grupo>
            <Linha
              icone={{ ios: 'chart.xyaxis.line', android: 'show_chart' }}
              cor="peso"
              titulo="Evolução"
              detalhe="Gráfico, resumo, IMC e dias da semana"
              valor={falta !== null && falta >= 0.05 ? `faltam ${formatarKg(falta)}` : undefined}
              onPress={() => router.navigate('/detalhes/peso-evolucao')}
            />
            <Linha
              icone={{ ios: 'bell.fill', android: 'notifications' }}
              cor="comida"
              titulo="Lembrete de pesagem"
              detalhe="Aviso para se pesar ao acordar"
              onPress={() => router.navigate('/detalhes/peso-lembrete')}
            />
          </Grupo>

          <ThemedText type="small" themeColor="textSecondary" style={{ paddingHorizontal: 4 }}>
            Pese-se ao acordar, antes de comer. Pode registrar mais vezes; a evolução usa a primeira
            do dia.
          </ThemedText>
        </>
      ) : null}
    </Tela>
  );
}
