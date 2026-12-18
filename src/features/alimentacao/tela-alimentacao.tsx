import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Tela } from '@/components/ui';
import { chaveDia } from '@/lib/datas';

import { CartaoRegistrar } from './cartao-registrar';
import { CartaoResumo } from './cartao-resumo';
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
import { HistoricoAlimentacao } from './historico-alimentacao';
import { ListaRefeicoes } from './lista-refeicoes';

type Meta = Awaited<ReturnType<typeof metaKcal>>;

export default function TelaAlimentacao() {
  const db = useSQLiteContext();

  const [carregando, setCarregando] = useState(true);
  const [meta, setMeta] = useState<Meta>(null);
  const [refeicoes, setRefeicoes] = useState<Refeicao[]>([]);
  const [frequentes, setFrequentes] = useState<Frequente[]>([]);
  const [tipo, setTipo] = useState<TipoRefeicao>(() => tipoPorHorario());
  /** Muda a cada salvar/apagar para o histórico recarregar. */
  const [contador, setContador] = useState(0);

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

  const aposMudanca = useCallback(async () => {
    await carregar();
    setContador((c) => c + 1);
  }, [carregar]);

  const total = somarMacros(refeicoes.map((r) => r.total));

  return (
    <Tela titulo="Comida" carregando={carregando}>
      <CartaoResumo total={total} meta={meta} />
      <CartaoRegistrar tipo={tipo} onTipo={setTipo} onSalvo={aposMudanca} />
      <Frequentes frequentes={frequentes} tipo={tipo} onMudou={aposMudanca} />
      <ListaRefeicoes refeicoes={refeicoes} onMudou={aposMudanca} />
      <HistoricoAlimentacao atualizacao={contador} />
    </Tela>
  );
}
