/* Movimento no app.
   - useMovimentoReduzido: desde 2026-12-21 (pedido do dono: "tire o glitch de tudo que está dando... quando eu clico nos
     botões") é SEMPRE verdadeiro. Todas as telas ficam como para quem pede "reduzir movimento": sem entradas animadas, sem o
     feixe girando na borda dos botões, sem brilhos passando e sem laços infinitos. Antes seguia o pedido do aparelho.
   - useMovimentoDoAparelho: o pedido do aparelho, de verdade. Só o RONDIN (componentes/Orbe.tsx e Orbe.web.tsx, a esfera de pontos) e a troca suave entre as
     perguntas da conversa (telas/Rondin.tsx), que o dono pediu, ainda se mexem, e param só para quem pede no aparelho. */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useMovimentoReduzido(): boolean {
  return true;
}

export function useMovimentoDoAparelho(): boolean {
  const [reduzido, setReduzido] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (vivo) setReduzido(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduzido(v));
    return () => { vivo = false; sub.remove(); };
  }, []);
  return reduzido;
}
