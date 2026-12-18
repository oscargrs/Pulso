import { Tela } from '@/components/ui';
import { HistoricoAlimentacao } from '@/features/alimentacao/historico-alimentacao';

export default function TelaHistoricoComida() {
  return (
    <Tela titulo="Histórico de comida" voltar>
      <HistoricoAlimentacao atualizacao={0} />
    </Tela>
  );
}
