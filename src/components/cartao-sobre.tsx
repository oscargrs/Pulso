import { useState } from 'react';
import { Linking } from 'react-native';

import { AvisoAtualizacao } from '@/components/aviso-atualizacao';
import { Carregando } from '@/components/carregando';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { procurarAtualizacao, REPOSITORIO, versaoAtual, type Atualizacao } from '@/lib/atualizacao';

/** Versão do app, procurar atualização na hora e o link do código no GitHub. */
export function CartaoSobre() {
  const tema = useTheme();
  const [procurando, setProcurando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [atualizacao, setAtualizacao] = useState<Atualizacao | null>(null);

  async function procurar() {
    setMensagem(null);
    setProcurando(true);
    try {
      const nova = await procurarAtualizacao();
      if (nova) setAtualizacao(nova);
      else setMensagem('Você já está na versão mais nova.');
    } catch {
      setMensagem('Não deu para procurar agora. Confira a internet e tente de novo.');
    } finally {
      setProcurando(false);
    }
  }

  return (
    <Cartao titulo="Sobre o Pulso">
      <ThemedText type="small" themeColor="textSecondary">
        Versão {versaoAtual()} · código aberto no GitHub. Quando sai uma versão nova, o Pulso avisa
        ao abrir.
      </ThemedText>
      {procurando ? (
        <Carregando cor={tema.primary} />
      ) : (
        <Botao
          rotulo="Procurar atualização"
          variante="secundario"
          onPress={() => void procurar()}
        />
      )}
      {mensagem ? <ThemedText type="small">{mensagem}</ThemedText> : null}
      <Botao
        rotulo="Ver o projeto no GitHub"
        variante="texto"
        onPress={() => void Linking.openURL(`https://github.com/${REPOSITORIO}`)}
      />
      <AvisoAtualizacao atualizacao={atualizacao} onFechar={() => setAtualizacao(null)} />
    </Cartao>
  );
}
