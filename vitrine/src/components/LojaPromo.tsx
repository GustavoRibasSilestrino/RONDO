/* A divulgação da lojinha na página inicial (desde 2026-11-18, no lugar das pastas do treino, a pedido do dono).
   De um lado o convite; do outro, desde 2026-11-27 (quando a loja passou a vender cada mascote separado), uma janela para a
   feirinha da loja (o cenário deitado) com cinco browniezinhos no caminho, um de cada raridade, cada um com o preço (a cena inteira leva para
   /loja). Antes era a barraca com os três pacotes no balcão. Fora da tela, os mascotes param de pular.
   Em 2026-12-04 (pedido do dono, "deixar mais bonita"): a barra das raridades, as formas de pagamento em plaquinhas, a placa
   "Aberto" pendurada na janela, os vaga-lumes e o céu de pixel atrás. O selo "Loja aberta" em cima do título saiu no mesmo
   dia, a pedido do dono.
   Em 2026-12-16 (pedido do dono: "essa tela está muito feia, os mascotes soltos ali estão totalmente estranhos") a cena da
   floresta saiu: os mascotes são modelos 3D e ficavam colados numa pintura 2D. Agora ficam numa estante de brinquedos, uma
   vitrine de vidro com duas prateleiras de madeira, cada mascote com a luz de cima na cor da raridade e a etiqueta pendurada
   na tábua. Quando a seção aparece na tela, as luzes da estante acendem uma a uma. */

import { useEffect, useRef } from "react";
import { MAIS_BARATO, RARIDADES, TOTAL_MASCOTES, nomeDe, preco } from "../data/loja";
import { useLojaAberta } from "../lib/lojaAberta";
import { reduceMotion, vars } from "../lib/util";
import { Estrelas, LOJA, Mascote } from "./LojaPartes";

/* as duas prateleiras [linha, coluna] da folha: em cima as raridades altas, embaixo as primeiras */
const PRATELEIRAS: [number, number][][] = [
  [[2, 2], [3, 9], [4, 4], [3, 10]],    // Browastronauta, Browsamurai, Browdragão, Browunicórnio
  [[0, 11], [1, 8], [2, 13], [1, 13]],  // Browsapo, Browpirata, Browpanda, Browdino
];

export function LojaPromo() {
  const raiz = useRef<HTMLElement>(null);
  const aberta = useLojaAberta();
  /* as luzes acendem na primeira vez que a estante aparece (40% dela na tela); quem pede menos movimento já a vê acesa */
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    if (reduceMotion || !("IntersectionObserver" in window)) { el.classList.add("is-acesa"); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.classList.add("is-acesa");
      io.disconnect();
    }, { threshold: 0.4 });
    io.observe(el.querySelector(".lojinha-estante") ?? el);   // a estante, não a seção: no celular ela fica embaixo do texto
    return () => io.disconnect();
  }, []);

  return (
    <section className="lojinha" id="loja" ref={raiz} aria-labelledby="lojinha-titulo">
      <div className="lojinha-in">
        <div className="lojinha-texto">
          <h2 id="lojinha-titulo">A lojinha do <span>RONDO</span> abriu as portas.</h2>
          <p>{TOTAL_MASCOTES} mascotinhos de treino para colecionar, do comum ao lendário. Você escolhe o seu, vê o preço e leva para a sua conta, sem sorteio.</p>
          {/* a escada das raridades, como uma barra de XP: do Comum à Lendária */}
          <div className="lojinha-raridades" aria-hidden="true">
            <ol>{RARIDADES.map((r) => <li key={r.id} data-r={r.id} />)}</ol>
            <span>{RARIDADES[0].nome}</span>
            <span>{RARIDADES[RARIDADES.length - 1].nome}</span>
          </div>
          <a className="px-btn lojinha-btn" href={LOJA}>
            Entrar na loja
            <svg viewBox="0 0 5 7" aria-hidden="true"><path d="M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v1H0z" /></svg>
          </a>
          <p className="lojinha-nota">
            A partir de <b>{preco(MAIS_BARATO)}</b>{aberta ? "" : ". Loja em prévia: por enquanto nada é cobrado."}
          </p>
          {aberta ? (
            <ul className="lojinha-pagamentos" aria-label="Formas de pagamento">
              {["Cartão", "Pix", "Apple Pay", "Google Pay"].map((f) => <li key={f}>{f}</li>)}
            </ul>
          ) : null}
        </div>
        <div className="lojinha-vitrine">
          {/* a plaquinha pendurada em cima da estante */}
          <span className="lojinha-placa" aria-hidden="true">{aberta ? "Aberto" : "Prévia"}</span>
          <a className="lojinha-estante" href={LOJA} aria-label="Abrir a loja de mascotinhos de treino" tabIndex={-1}>
            {PRATELEIRAS.map((prateleira, p) => (
              <div className="lojinha-prateleira" key={p} aria-hidden="true">
                <ul className="lojinha-itens">
                  {prateleira.map(([linha, coluna], j) => (
                    <li key={`${linha}-${coluna}`} data-r={RARIDADES[linha].id} style={vars({ "--i": p * 4 + j })}>
                      <Mascote linha={linha} coluna={coluna} />
                    </li>
                  ))}
                </ul>
                <span className="lojinha-tabua" />
                <ul className="lojinha-etiquetas">
                  {prateleira.map(([linha, coluna]) => (
                    <li key={`${linha}-${coluna}`} data-r={RARIDADES[linha].id}>
                      <Estrelas n={RARIDADES[linha].estrelas} />
                      <b>{nomeDe(linha, coluna)}</b>
                      <i>{preco(RARIDADES[linha].centavos)}</i>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </a>
        </div>
      </div>
    </section>
  );
}
