import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Segmentos } from '@/components/ui';
import { lerAparencia, salvarAparencia, type Aparencia } from '@/lib/aparencia';

/** Escolha entre modo claro, escuro ou seguir o celular. Vale na hora, sem precisar salvar. */
export function CartaoAparencia() {
  const db = useSQLiteContext();
  const [valor, setValor] = useState<Aparencia | null>(null);

  useEffect(() => {
    lerAparencia(db)
      .then(setValor)
      .catch(() => setValor('automatico'));
  }, [db]);

  if (!valor) return null;

  return (
    <Cartao titulo="Aparência">
      <Segmentos<Aparencia>
        opcoes={[
          { valor: 'automatico', rotulo: 'Automático' },
          { valor: 'claro', rotulo: 'Claro' },
          { valor: 'escuro', rotulo: 'Escuro' },
        ]}
        valor={valor}
        onChange={(v) => {
          setValor(v);
          void salvarAparencia(db, v);
        }}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {valor === 'automatico'
          ? 'Segue o modo do celular: escuro quando o celular estiver escuro.'
          : valor === 'escuro'
            ? 'O app fica sempre escuro, mais confortável à noite.'
            : 'O app fica sempre claro.'}
      </ThemedText>
    </Cartao>
  );
}
