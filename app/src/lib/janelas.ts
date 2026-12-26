/* Quantas janelas do meio da tela (Janela.tsx) estão abertas agora. O aviso de nível novo espera elas fecharem: antes ele aparecia
   por trás do resumo do treino (2026-12-26). */
import { useSyncExternalStore } from 'react';

let abertas = 0;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

/* devolve a função que fecha a conta */
export function contarJanela(): () => void {
  abertas += 1; avisar();
  let contada = true;
  return () => { if (contada) { contada = false; abertas -= 1; avisar(); } };
}

const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useJanelasAbertas = (): number => useSyncExternalStore(assinar, () => abertas, () => 0);
