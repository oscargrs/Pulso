import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Tela } from '@/components/ui';
import { CartaoSequencias } from '@/features/metas/cartao-sequencias';
import { sequenciasLocais, sequenciasSaude, type Sequencia } from '@/features/metas/sequencias';
import { tiposLiberados } from '@/features/saude/health-connect';

export default function TelaSequencias() {
  const db = useSQLiteContext();
  const [lista, setLista] = useState<Sequencia[] | null>(null);

  const carregar = useCallback(async () => {
    const locais = await sequenciasLocais(db);
    setLista(locais);
    const hc = await tiposLiberados()
      .then((l) => sequenciasSaude(db, l))
      .catch(() => []);
    setLista([...locais, ...hc]);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar])
  );

  return (
    <Tela titulo="Sequências" voltar carregando={!lista}>
      {lista ? <CartaoSequencias sequencias={lista} titulo="" /> : null}
      <ThemedText type="small" themeColor="textSecondary" style={{ paddingHorizontal: 4 }}>
        Dias seguidos cumprindo cada meta. A de hoje só conta contra quando o dia acaba. O exercício
        conta em semanas. As metas ficam em Ajustes.
      </ThemedText>
    </Tela>
  );
}
