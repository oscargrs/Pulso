import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { Tela } from '@/components/ui';
import { useCarga } from '@/hooks/use-carga';
import {
  adicionarRecipiente,
  apagarRecipiente,
  listarRecipientes,
  type Recipiente,
} from '@/features/agua/dados';
import { RecipientesAgua } from '@/features/agua/recipientes-agua';

export default function TelaRecipientes() {
  const db = useSQLiteContext();
  const [lista, setLista] = useState<Recipiente[] | null>(null);

  const carregar = useCallback(async () => setLista(await listarRecipientes(db)), [db]);

  const carga = useCarga(carregar);

  return (
    <Tela titulo="Copos e garrafas" voltar carregando={!lista} carga={carga}>
      {lista ? (
        <RecipientesAgua
          recipientes={lista}
          onAdicionar={async (nome, ml) => {
            await adicionarRecipiente(db, nome, ml);
            await carga.recarregar();
          }}
          onApagar={async (id) => {
            await apagarRecipiente(db, id);
            await carga.recarregar();
          }}
        />
      ) : null}
    </Tela>
  );
}
