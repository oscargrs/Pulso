import { useLocalSearchParams } from 'expo-router';

import TelaSaude, { TITULOS_DETALHE, type DetalheSaude } from '@/features/saude/tela-saude';

export default function TelaDetalheSaude() {
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const detalhe: DetalheSaude = tipo && tipo in TITULOS_DETALHE ? (tipo as DetalheSaude) : 'passos';
  return <TelaSaude detalhe={detalhe} />;
}
