import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Grupo, Linha, Tela } from '@/components/ui';
import { chaveDia } from '@/lib/datas';

import { CartaoRegistrar } from './cartao-registrar';
import { HeroiComida } from './cartao-resumo';
import {
  listarFrequentes,
  metaKcal,
  refeicoesDoDia,
  somarMacros,
  tipoPorHorario,
  type Frequente,
  type Refeicao,
  type TipoRefeicao,
} from './dados';
import { Frequentes } from './frequentes';
import { ListaRefeicoes } from './lista-refeicoes';

type Meta = Awaited<ReturnType<typeof metaKcal>>;

/**
 * Comida: o painel azul com as calorias de hoje, o registro (com IA ou frequentes) e as
 * refeições do dia. O histórico fica a um toque.
 */
export default function TelaAlimentacao() {
  const db = useSQLiteContext();

  const [carregando, setCarregando] = useState(true);
  const [meta, setMeta] = useState<Meta>(null);
  const [refeicoes, setRefeicoes] = useState<Refeicao[]>([]);
  const [frequentes, setFrequentes] = useState<Frequente[]>([]);
  const [tipo, setTipo] = useState<TipoRefeicao>(() => tipoPorHorario());

  const carregar = useCallback(async () => {
    const [m, refs, freqs] = await Promise.all([
      metaKcal(db),
      refeicoesDoDia(db, chaveDia()),
      listarFrequentes(db),
    ]);
    setMeta(m);
    setRefeicoes(refs);
    setFrequentes(freqs);
    setCarregando(false);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar])
  );

  const total = somarMacros(refeicoes.map((r) => r.total));

  return (
    <Tela titulo="Comida" carregando={carregando}>
      <HeroiComida total={total} meta={meta} />
      <CartaoRegistrar tipo={tipo} onTipo={setTipo} onSalvo={carregar} />
      <Frequentes frequentes={frequentes} tipo={tipo} onMudou={carregar} />
      <ListaRefeicoes refeicoes={refeicoes} onMudou={carregar} />
      <Grupo>
        <Linha
          icone={{ ios: 'chart.bar.fill', android: 'bar_chart' }}
          cor="comida"
          titulo="Histórico"
          detalhe="Calorias por dia e por refeição"
          onPress={() => router.navigate('/detalhes/comida-historico')}
        />
      </Grupo>
    </Tela>
  );
}
