import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Grupo, Linha, Tela } from '@/components/ui';
import { useCarga } from '@/hooks/use-carga';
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

  const carga = useCarga(carregar);

  const total = somarMacros(refeicoes.map((r) => r.total));

  return (
    <Tela titulo="Comida" carregando={carregando} carga={carga}>
      <HeroiComida total={total} meta={meta} />
      <CartaoRegistrar tipo={tipo} onTipo={setTipo} onSalvo={carga.recarregar} />
      <Frequentes frequentes={frequentes} tipo={tipo} onMudou={carga.recarregar} />
      <ListaRefeicoes refeicoes={refeicoes} onMudou={carga.recarregar} />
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
