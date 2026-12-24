/* A altura da tela no celular, parada (pedido do dono, 2026-12-24: "arruma esse zoom que dá quando eu desço a tela").
   No celular, a barra do navegador some quando a pessoa desce a página e volta quando ela sobe. Em alguns navegadores (os
   que abrem dentro de outro app, como o do vídeo do dono) a própria janela da página muda de altura nessa hora, e aí até o
   svh muda: a primeira tela crescia e encolhia, e a cena da cabeça (lib/heroCena.ts) era desenhada de novo em outro
   tamanho, como um zoom indo e voltando.
   Aqui a altura é medida uma vez e vira a variável --vh (1% da tela, em px), que o CSS usa no lugar de svh e vh. Ela só é
   medida de novo quando a LARGURA muda (o aparelho virou), nunca quando só a altura muda. No computador (sem toque)
   nada disso roda: --vh continua 1svh (base.css) e a página segue o tamanho da janela. */
export function pararAlturaDaTela() {
  if (!matchMedia("(hover: none) and (pointer: coarse)").matches) return;
  const raiz = document.documentElement;
  let largura = 0;
  const medir = () => {
    if (innerWidth === largura) return;
    largura = innerWidth;
    raiz.style.setProperty("--vh", `${(innerHeight / 100).toFixed(2)}px`);
  };
  medir();
  addEventListener("resize", medir, { passive: true });
}
