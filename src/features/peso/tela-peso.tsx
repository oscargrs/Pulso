import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Cartao, Tela, Vazio } from '@/components/ui';
import { buscarPerfil, type Perfil } from '@/db/perfil';

import { CartaoRegistrar } from './cartao-registrar';
import { CartaoResumo, calcularResumo } from './cartao-resumo';
import {
  adicionarPesagem,
  apagarPesagem,
  pesagensDoDia,
  sequenciaDias,
  serieDiaria,
  ultimaPesagem,
  type Pesagem,
  type PontoDiario,
} from './dados';
import { DiasDaSemana } from './dias-semana';
import { GraficoEvolucao } from './grafico-evolucao';
import { LembretePeso } from './lembrete-peso';
import { PesagensHoje } from './pesagens-hoje';

type Estado = {
  ultima: Pesagem | null;
  hoje: Pesagem[];
  serie: PontoDiario[];
  sequencia: number;
  perfil: Perfil | null;
};

export default function TelaPeso() {
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<Estado | null>(null);

  const carregar = useCallback(async () => {
    const [ultima, hoje, serie, sequencia, perfil] = await Promise.all([
      ultimaPesagem(db),
      pesagensDoDia(db),
      serieDiaria(db),
      sequenciaDias(db),
      buscarPerfil(db).catch(() => null),
    ]);
    setEstado({ ultima, hoje, serie, sequencia, perfil });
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

  async function apagar(id: number) {
    await apagarPesagem(db, id);
    await carregar();
  }

  const resumo = estado
    ? calcularResumo(
        estado.serie,
        estado.ultima?.kg ?? null,
        estado.sequencia,
        estado.perfil?.altura_cm ?? null,
        estado.perfil?.meta_peso_kg ?? null
      )
    : null;

  return (
    <Tela titulo="Peso" subtitulo="Uma pesagem por dia, de preferência ao acordar" carregando={!estado}>
      {estado ? (
        <>
          <CartaoRegistrar ultima={estado.ultima} onSalvar={salvar} />
          {resumo ? (
            <CartaoResumo resumo={resumo} />
          ) : (
            <Cartao>
              <Vazio texto="Seu resumo aparece aqui depois da primeira pesagem." />
            </Cartao>
          )}
          {estado.serie.length > 0 ? (
            <GraficoEvolucao serie={estado.serie} metaKg={estado.perfil?.meta_peso_kg ?? null} />
          ) : null}
          <PesagensHoje pesagens={estado.hoje} onApagar={apagar} />
          {estado.serie.length > 0 ? <DiasDaSemana serie={estado.serie} /> : null}
          <LembretePeso />
        </>
      ) : null}
    </Tela>
  );
}
