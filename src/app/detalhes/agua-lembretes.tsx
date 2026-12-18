import { Tela } from '@/components/ui';
import { LembretesAguaCartao } from '@/features/agua/lembretes-agua-cartao';

export default function TelaLembretesAgua() {
  return (
    <Tela titulo="Lembretes de água" voltar>
      <LembretesAguaCartao />
    </Tela>
  );
}
