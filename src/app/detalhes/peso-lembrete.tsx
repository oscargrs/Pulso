import { Tela } from '@/components/ui';
import { LembretePeso } from '@/features/peso/lembrete-peso';

export default function TelaLembretePeso() {
  return (
    <Tela titulo="Lembrete de pesagem" voltar>
      <LembretePeso />
    </Tela>
  );
}
