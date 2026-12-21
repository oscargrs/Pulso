import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Depois disto, a tela avisa que está demorando e oferece tentar de novo */
const DEMORA_MS = 6000;

export type Carga = {
  /** Motivo da falha, em texto para a pessoa; null quando deu certo */
  erro: string | null;
  demorando: boolean;
  recarregar: () => Promise<void>;
};

/** Explica a falha em português e guarda o texto técnico no fim, para dar para relatar. */
export function motivoDaFalha(e: unknown): string {
  const tecnico = e instanceof Error ? e.message : String(e);
  const t = tecnico.toLowerCase();
  const motivo = /disk is full|database or disk|enospc|no space/.test(t)
    ? 'O celular está sem espaço livre.'
    : /locked|busy/.test(t)
      ? 'Os dados estavam ocupados com outra gravação.'
      : /corrupt|malformed|not a database/.test(t)
        ? 'O arquivo de dados do Pulso está com defeito.'
        : 'Não deu para ler os dados salvos no celular.';
  return `${motivo}\n\nDetalhe: ${tecnico.slice(0, 200)}`;
}

/**
 * Carrega os dados de uma tela ao abrir, ao voltar para ela e ao voltar para o app.
 * Nunca falha em silêncio: o erro e a demora vão para a Tela, que mostra o motivo.
 */
export function useCarga(
  carregar: () => Promise<void>,
  /** false em telas com formulário, para não apagar o que a pessoa estava digitando */
  { aoVoltarAoApp = true }: { aoVoltarAoApp?: boolean } = {}
): Carga {
  const [erro, setErro] = useState<string | null>(null);
  const [demorando, setDemorando] = useState(false);
  // só a tentativa mais recente muda o aviso
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const meu = ++pedido.current;
    setDemorando(false);
    const relogio = setTimeout(() => {
      if (meu === pedido.current) setDemorando(true);
    }, DEMORA_MS);
    try {
      await carregar();
      if (meu === pedido.current) setErro(null);
    } catch (e) {
      if (meu === pedido.current) setErro(motivoDaFalha(e));
    } finally {
      clearTimeout(relogio);
      if (meu === pedido.current) setDemorando(false);
    }
  }, [carregar]);

  useFocusEffect(
    useCallback(() => {
      void recarregar();
      if (!aoVoltarAoApp) return;
      const inscricao = AppState.addEventListener('change', (s) => {
        if (s === 'active') void recarregar();
      });
      return () => inscricao.remove();
    }, [recarregar, aoVoltarAoApp])
  );

  return { erro, demorando, recarregar };
}
