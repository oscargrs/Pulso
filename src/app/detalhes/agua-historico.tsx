import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Tela } from '@/components/ui';
import { buscarPerfil } from '@/db/perfil';
import {
  mediaPorDiaDaSemana,
  totaisUltimosDias,
  type MediaDiaSemana,
  type TotalDia,
} from '@/features/agua/dados';
import { DiasSemanaAgua } from '@/features/agua/dias-semana-agua';
import { HistoricoAgua, type Periodo } from '@/features/agua/historico-agua';

export default function TelaHistoricoAgua() {
  const db = useSQLiteContext();
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [dados, setDados] = useState<{
    meta: number;
    totais: TotalDia[];
    medias: MediaDiaSemana[];
  } | null>(null);

  const carregar = useCallback(
    async (p: Periodo) => {
      const [perfil, totais, medias] = await Promise.all([
        buscarPerfil(db),
        totaisUltimosDias(db, p === 'semana' ? 7 : 30),
        mediaPorDiaDaSemana(db, 8),
      ]);
      setDados({ meta: perfil.meta_agua_ml, totais, medias });
    },
    [db]
  );

  useFocusEffect(
    useCallback(() => {
      void carregar(periodo);
    }, [carregar, periodo])
  );

  return (
    <Tela titulo="Histórico de água" voltar carregando={!dados}>
      {dados ? (
        <>
          <HistoricoAgua
            periodo={periodo}
            onPeriodo={setPeriodo}
            totais={dados.totais}
            meta={dados.meta}
          />
          <DiasSemanaAgua medias={dados.medias} />
        </>
      ) : null}
    </Tela>
  );
}
