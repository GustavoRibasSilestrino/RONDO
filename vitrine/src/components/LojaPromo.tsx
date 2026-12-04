/* A divulgação da lojinha na página inicial (desde 2026-11-18, no lugar das pastas do treino, a pedido do dono).
   De um lado o convite; do outro, desde 2026-11-27 (quando a loja passou a vender cada mascote separado), uma janela para a
   feirinha da loja (o cenário deitado) com cinco browniezinhos no caminho, um de cada raridade, cada um com o preço (a cena inteira leva para
   /loja). Antes era a barraca com os três pacotes no balcão. Fora da tela, os mascotes param de pular.
   Em 2026-12-04 (pedido do dono, "deixar mais bonita"): o selo de loja aberta, a barra das raridades, as formas de pagamento
   em plaquinhas, a placa "Aberto" pendurada na janela, os vaga-lumes e o céu de pixel atrás. */
import { useEffect, useRef } from "react";
import { MAIS_BARATO, RARIDADES, TOTAL_MASCOTES, nomeDe, preco } from "../data/loja";
import { useLojaAberta } from "../lib/lojaAberta";
import { reduceMotion, vars } from "../lib/util";
import { LOJA, Mascote } from "./LojaPartes";

/* um de cada raridade: o Browsapo, o Browdino, o Browfogo, o Browninja e o Browdragão */
const NO_GRAMADO: [number, number][] = [[0, 11], [1, 13], [2, 4], [3, 11], [4, 4]];

export function LojaPromo() {
  const raiz = useRef<HTMLElement>(null);
  const aberta = useLojaAberta();
  useEffect(() => {
    const el = raiz.current;
    if (!el || reduceMotion || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("is-off", !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="lojinha" id="loja" ref={raiz} aria-labelledby="lojinha-titulo">
      <div className="lojinha-in">
        <div className="lojinha-texto">
          <p className="lojinha-selo" data-aberta={aberta || undefined}><i aria-hidden="true" />{aberta ? "Loja aberta" : "Loja em prévia"}</p>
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
          {/* a plaquinha pendurada em cima da janela */}
          <span className="lojinha-placa" aria-hidden="true">{aberta ? "Aberto" : "Prévia"}</span>
          <a className="lojinha-cena" href={LOJA} aria-label="Abrir a loja de mascotinhos de treino" tabIndex={-1}>
            {/* vaga-lumes sobre o gramado */}
            <span className="lojinha-vagalumes" aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => <i key={i} style={vars({ "--i": i })} />)}
            </span>
            <ul className="lojinha-gramado" aria-hidden="true">
              {NO_GRAMADO.map(([linha, coluna], i) => (
                <li key={i} data-r={RARIDADES[linha].id} style={vars({ "--i": i })}>
                  <Mascote linha={linha} coluna={coluna} />
                  <span className="lojinha-etiqueta"><b>{nomeDe(linha, coluna)}</b><i>{preco(RARIDADES[linha].centavos)}</i></span>
                </li>
              ))}
            </ul>
          </a>
        </div>
      </div>
    </section>
  );
}
