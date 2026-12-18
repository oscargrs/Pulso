import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Cartao, Tela, Vazio } from '@/components/ui';
import { buscarPerfil, type Perfil } from '@/db/perfil';
import { CartaoResumo, calcularResumo } from '@/features/peso/cartao-resumo';
import {
  sequenciaDias,
  serieDiaria,
  ultimaPesagem,
  type Pesagem,
  type PontoDiario,
} from '@/features/peso/dados';
import { DiasDaSemana } from '@/features/peso/dias-semana';
import { GraficoEvolucao } from '@/features/peso/grafico-evolucao';

type Estado = {
  ultima: Pesagem | null;
  serie: PontoDiario[];
  sequencia: number;
  perfil: Perfil | null;
};

export default function TelaEvolucaoPeso() {
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<Estado | null>(null);

  const carregar = useCallback(async () => {
    const [ultima, serie, sequencia, perfil] = await Promise.all([
      ultimaPesagem(db),
      serieDiaria(db),
      sequenciaDias(db),
      buscarPerfil(db).catch(() => null),
    ]);
    setEstado({ ultima, serie, sequencia, perfil });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar().catch(() => {});
    }, [carregar])
  );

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
    <Tela titulo="Evolução do peso" voltar carregando={!estado}>
      {estado && resumo ? (
        <>
          <GraficoEvolucao serie={estado.serie} metaKg={estado.perfil?.meta_peso_kg ?? null} />
          <CartaoResumo resumo={resumo} />
          <DiasDaSemana serie={estado.serie} />
        </>
      ) : estado ? (
        <Cartao>
          <Vazio texto="A evolução aparece aqui depois da primeira pesagem." />
        </Cartao>
      ) : null}
    </Tela>
  );
}
