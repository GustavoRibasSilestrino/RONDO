/* Uma situação que vive fora das telas (ex.: o perfil que está sendo salvo): sair da aba não a perde, e quem voltar vê onde ela
   está. Usa useState por dentro, para mudar no mesmo desenho que o estado do app (sem piscar o valor antigo no meio). */
import { useEffect, useState } from 'react';

export function criarSituacao<T extends object>(inicial: T) {
  let atual = inicial;
  const ouvintes = new Set<(v: T) => void>();
  return {
    ler: (): T => atual,
    publicar: (v: T): void => { atual = v; ouvintes.forEach((f) => f(v)); },
    usar: function useSituacao(): T {
      const [valor, setValor] = useState(atual);
      useEffect(() => {
        setValor(atual);   // pode ter mudado entre o desenho e este momento
        ouvintes.add(setValor);
        return () => { ouvintes.delete(setValor); };
      }, []);
      return valor;
    },
  };
}
