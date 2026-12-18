/* A divulgação da lojinha na página inicial (desde 2026-11-18, no lugar das pastas do treino, a pedido do dono).
   Histórico: a barraca com os três pacotes (até 2026-11-27), a janela para a feirinha com cinco mascotes (até 2026-12-16) e a
   estante de brinquedos com duas prateleiras (até 2026-12-18).
   Desde 2026-12-18 (pedido do dono, com a referência de uma vitrine de potes de geleia que giram numa roda: "do jeito que está
   tá muito feio"): o convite fica no alto, centralizado, e embaixo dele nasce um grande disco roxo com o nome da loja escrito
   em volta da borda. Em cima do disco, vinte mascotes ficam numa roda, cada um inclinado no sentido dela, com as estrelas da
   raridade. Ao rolar a página, a roda gira (e o texto do disco gira ao contrário). No computador, uma etiqueta segue o mouse
   sobre a roda: "Ver na loja", ou o nome e o preço do mascote embaixo dele. O fundo continua preto, emendando nas nuvens. */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MAIS_BARATO, RARIDADES, TOTAL_MASCOTES, nomeDe, preco } from "../data/loja";
import { gsap } from "../lib/gsap";
import { useLojaAberta } from "../lib/lojaAberta";
import { reduceMotion, vars } from "../lib/util";
import { LOJA, Mascote } from "./LojaPartes";
import { Btn } from "./ui";

/* os vinte da roda, [linha, coluna] da folha, misturando as raridades para os vizinhos nunca serem da mesma */
const RODA: [number, number][] = [
  [4, 4], [0, 11], [2, 2], [1, 8], [3, 9], [0, 2], [2, 13], [1, 13], [4, 0], [0, 5],
  [3, 10], [1, 5], [2, 9], [0, 9], [4, 6], [1, 9], [3, 11], [0, 12], [2, 4], [0, 0],
];
const PASSO = 360 / RODA.length;   // 18 graus entre um mascote e o próximo
const TEXTO_DISCO = `LOJINHA DO RONDO  ✦  ${TOTAL_MASCOTES} MASCOTINHOS DE TREINO  ✦  DO COMUM AO LENDÁRIO  ✦  `;

export function LojaPromo() {
  const raiz = useRef<HTMLElement>(null);
  const palco = useRef<HTMLAnchorElement>(null);
  const etiqueta = useRef<HTMLSpanElement>(null);
  const [rotulo, setRotulo] = useState<string | null>(null);
  const aberta = useLojaAberta();

  /* a roda gira com a rolagem: da entrada da seção na tela até a saída, 90 graus; o texto do disco gira ao contrário */
  useLayoutEffect(() => {
    if (reduceMotion || !raiz.current) return;
    const ctx = gsap.context(() => {
      const rolagem = { trigger: raiz.current, start: "top bottom", end: "bottom top", scrub: 0.6 };
      gsap.fromTo(".lojinha-roda", { rotate: 30 }, { rotate: -60, ease: "none", scrollTrigger: rolagem });
      gsap.fromTo(".lojinha-disco-texto", { rotate: -10 }, { rotate: 35, ease: "none", scrollTrigger: { ...rolagem } });
    }, raiz);
    return () => ctx.revert();
  }, []);

  /* a etiqueta que segue o mouse (só com mouse de verdade; no toque ela não existe) */
  useEffect(() => {
    const el = palco.current, et = etiqueta.current;
    if (!el || !et || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let quadro = 0, x = 0, y = 0;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x = e.clientX - r.left; y = e.clientY - r.top;
      if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; et.style.translate = `${x}px ${y}px`; });
      const item = (e.target as HTMLElement).closest<HTMLElement>("[data-nome]");
      setRotulo(item ? `${item.dataset.nome} · ${item.dataset.preco}` : null);
    };
    const entrar = () => el.classList.add("com-mouse");
    const sair = () => { el.classList.remove("com-mouse"); setRotulo(null); };
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerenter", entrar);
    el.addEventListener("pointerleave", sair);
    return () => {
      cancelAnimationFrame(quadro);
      el.removeEventListener("pointermove", mover);
      el.removeEventListener("pointerenter", entrar);
      el.removeEventListener("pointerleave", sair);
    };
  }, []);

  return (
    <section className="lojinha" id="loja" ref={raiz} aria-labelledby="lojinha-titulo">
      <div className="lojinha-topo">
        {/* desde 2026-12-18 (pedido do dono) nas mesmas letras da primeira tela: o título em Archivo, com a palavra "portas"
            escrita à mão em Caveat, a frase e o botão na Bricolage */}
        <h2 id="lojinha-titulo" aria-label="A lojinha do RONDO abriu as portas.">
          <span className="ln">A lojinha do RONDO</span>
          <span className="ln trail">abriu as <em className="lojinha-mao">portas</em>.</span>
        </h2>
        <p>{TOTAL_MASCOTES} mascotinhos de treino para colecionar, do comum ao lendário. Você escolhe o seu, vê o preço e leva para a sua conta, sem sorteio.</p>
        <Btn href={LOJA}>Entrar na loja <span className="arrow">→</span></Btn>
        <p className="lojinha-nota">
          A partir de <b>{preco(MAIS_BARATO)}</b>
          {aberta ? ". Cartão, Pix, Apple Pay e Google Pay." : ". Loja em prévia: por enquanto nada é cobrado."}
        </p>
      </div>

      {/* o palco: o disco e a roda de mascotes; tudo leva para a loja (o botão acima é o caminho pelo teclado) */}
      <a className="lojinha-palco" href={LOJA} ref={palco} tabIndex={-1} aria-hidden="true">
        <span className="lojinha-disco">
          <svg className="lojinha-disco-texto" viewBox="0 0 1000 1000">
            <defs><path id="lojinha-volta" d="M500 500m-400 0a400 400 0 1 1 800 0a400 400 0 1 1 -800 0" /></defs>
            <text><textPath href="#lojinha-volta" textLength="2500" lengthAdjust="spacing">{TEXTO_DISCO.repeat(2)}</textPath></text>
          </svg>
        </span>
        <span className="lojinha-roda">
          {RODA.map(([linha, coluna], i) => {
            const r = RARIDADES[linha];
            return (
              <span className="lojinha-item" key={`${linha}-${coluna}`} data-r={r.id} data-nome={nomeDe(linha, coluna)} data-preco={preco(r.centavos)}
                style={vars({ "--a": `${i * PASSO}deg`, "--i": i })}>
                <span className="lojinha-halo" />
                <Mascote linha={linha} coluna={coluna} />
                <span className="lojinha-preco"><i />{preco(r.centavos)}</span>
              </span>
            );
          })}
        </span>
        <span className="lojinha-etiqueta" ref={etiqueta}><b>{rotulo ?? "Ver na loja"}</b><span aria-hidden="true">↗</span></span>
      </a>
    </section>
  );
}
