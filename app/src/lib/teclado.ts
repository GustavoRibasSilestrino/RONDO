/* O teclado do celular no NAVEGADOR (2026-12-26): ele sobe por cima da página sem mudar o tamanho dela, então uma janela no meio
   da tela ficava com metade escondida. Aqui se mede o pedaço que continua à vista (visualViewport), e a janela se encaixa nele.
   No app instalado quem cuida disso é o KeyboardAvoidingView; lá este valor é sempre { topo: 0, base: 0 }. */
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type Vista = { topo: number; base: number };   // quanto falta em cima e embaixo, em px
const INTEIRA: Vista = { topo: 0, base: 0 };
const MINIMO = 120;   // menos que isso é a barra do navegador, não o teclado

export function useTecladoWeb(ativo: boolean): Vista {
  const [vista, setVista] = useState<Vista>(INTEIRA);
  useEffect(() => {
    if (!ativo || Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return undefined;
    const vv = window.visualViewport;
    const medir = () => {
      const coberto = document.documentElement.clientHeight - vv.height;
      const nova = vv.scale > 1.01 || coberto < MINIMO ? INTEIRA : { topo: Math.round(vv.offsetTop), base: Math.max(0, Math.round(coberto - vv.offsetTop)) };
      setVista((v) => (v.topo === nova.topo && v.base === nova.base ? v : nova));
    };
    medir();
    vv.addEventListener('resize', medir);
    vv.addEventListener('scroll', medir);
    return () => { vv.removeEventListener('resize', medir); vv.removeEventListener('scroll', medir); setVista(INTEIRA); };
  }, [ativo]);

  /* a janela encolheu: o campo que a pessoa está preenchendo volta para a parte que aparece */
  const comTeclado = vista.base > 0;
  useEffect(() => {
    if (!comTeclado) return undefined;
    const id = setTimeout(() => {
      const el = document.activeElement;
      if (el instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(el.tagName)) el.scrollIntoView({ block: 'center' });
    }, 60);
    return () => clearTimeout(id);
  }, [comTeclado]);
  return vista;
}
