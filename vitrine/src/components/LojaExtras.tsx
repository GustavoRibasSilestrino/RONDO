/* O LÁPIS da loja de browniezinhos (LojaLapis), desde 2026-11-19 (pedido do dono), no mesmo pixel art da loja: um item à
   venda, como os mascotes. Dá um nome próprio a um browniezinho da coleção. Compra-se aqui, fica guardado na conta e é usado no app
   (Perfil > Coleção > o lápis): a pessoa escolhe o mascote, digita o nome e confirma. Cada lápis vale um nome. Pede a conta e,
   com a loja fechada, mostra "Em breve". Desde 2026-12-01 é pago pela Stripe, com o mesmo pagamento embutido dos
   mascotinhos (lib/stripeEmbutido.ts), aberto aqui mesmo no cartão do lápis.
   (A troca de repetidos chegou a ter uma seção aqui; a pedido do dono ela ficou só no app, onde dá para achar a pessoa pela @
   ou entre quem a conta segue: app/src/telas/perfil/MascotePopups.tsx.) */
import { useEffect, useRef, useState } from "react";
import { LAPIS, preco } from "../data/loja";
import { ErroApi, esperarPedido, iniciarPagamentoLapis } from "../lib/api";
import { montarPagamento } from "../lib/stripeEmbutido";
import { contaRecusada, rotuloDa, useConta } from "../lib/conta";
import { ENTRAR_LOJA } from "../lib/rotas";

/* ---------- pixel art desenhada a partir de um mapa de letras (cada letra, uma cor; ponto = vazio) ---------- */
function Pixels({ mapa, cores, className, rotulo }: { mapa: string[]; cores: Record<string, string>; className?: string; rotulo?: string }) {
  const caminhos: Record<string, string> = {};
  mapa.forEach((linha, y) => [...linha].forEach((c, x) => { if (cores[c]) caminhos[c] = `${caminhos[c] ?? ""}M${x} ${y}h1v1h-1z`; }));
  return (
    <svg className={className} viewBox={`0 0 ${mapa[0].length} ${mapa.length}`} shapeRendering="crispEdges" role={rotulo ? "img" : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}>
      {Object.entries(caminhos).map(([c, d]) => <path key={c} d={d} fill={cores[c]} />)}
    </svg>
  );
}

/* o lápis: ponta de grafite embaixo à esquerda, corpo amarelo, virola de metal e borracha rosa em cima à direita.
   (o mesmo desenho está no app: app/src/componentes/LapisPixel.tsx) */
const LAPIS_MAPA = [
  "............KK..",
  "...........KPPK.",
  "..........KPPPK.",
  ".........KMPPK..",
  "........KYMMK...",
  ".......KYYyK....",
  "......KYYyK.....",
  ".....KYYyK......",
  "....KYYyK.......",
  "...KYYyK........",
  "..KWYyK.........",
  "..KWWK..........",
  ".KGWK...........",
  ".KGK............",
  ".KK.............",
  "................",
];
const LAPIS_CORES = { K: "#1b0d06", Y: "#ffc83d", y: "#d2921a", P: "#ff8fa3", M: "#c9c4da", W: "#f6dfb8", G: "#4d3489" };
export const LapisPixel = ({ className, rotulo }: { className?: string; rotulo?: string }) => <Pixels mapa={LAPIS_MAPA} cores={LAPIS_CORES} className={className} rotulo={rotulo} />;

const mensagem = (e: unknown, padrao: string) => (e instanceof ErroApi ? e.message : padrao);

/* ============================== o lápis ============================== */
type Fase = "parado" | "abrindo" | "pagando" | "confirmando" | "esperando";

export function LojaLapis({ lapis, aoComprar, podeComprar, teste = false }: { lapis: number; aoComprar: (n: number) => void; podeComprar: boolean | null; teste?: boolean }) {
  const { token, conta } = useConta();
  const [fase, setFase] = useState<Fase>("parado");
  const [erro, setErro] = useState("");
  const [comprou, setComprou] = useState(false);
  const [recusada, setRecusada] = useState(false);   // o servidor disse que a loja está fechada
  const [pagamento, setPagamento] = useState<{ pedido: number; segredo: string; chave: string } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const fechada = podeComprar === false || recusada;

  const comprar = async () => {
    if (!token || fase !== "parado") return;
    setErro(""); setFase("abrindo");
    try {
      const r = await iniciarPagamentoLapis(token);
      setPagamento({ pedido: r.pedido, segredo: r.client_secret, chave: r.chave });
      setFase("pagando");
    } catch (e) {
      const status = e instanceof ErroApi ? e.status : undefined;
      setFase("parado");
      if (status === 401) contaRecusada();
      else if (status === 403 && /em breve/i.test(mensagem(e, ""))) setRecusada(true);
      else setErro(mensagem(e, "Não deu para comprar agora. Tente de novo."));
    }
  };

  /* o pagamento da Stripe montado no cartão do lápis; terminado, espera a confirmação e soma o lápis */
  useEffect(() => {
    const el = caixa.current;
    if (fase !== "pagando" || !pagamento || !el || !token) return undefined;
    let vale = true;
    let desmontar: (() => void) | null = null;
    const terminou = async () => {
      if (!vale) return;
      setFase("confirmando");
      const p = await esperarPedido(token, pagamento.pedido, 45_000, () => vale);
      if (!vale) return;
      if (p?.status === "pago") { aoComprar(p.quantidade); setComprou(true); setPagamento(null); setFase("parado"); }
      else if (p) { setPagamento(null); setFase("parado"); setErro("O pagamento não foi concluído. Nada foi cobrado; dá para tentar de novo."); }
      else setFase("esperando");
    };
    montarPagamento(pagamento.chave, pagamento.segredo, el, () => { void terminou(); })
      .then((d) => { if (vale) desmontar = d; else d(); })
      .catch((e: Error) => { if (vale) { setFase("parado"); setPagamento(null); setErro(e.message); } });
    return () => { vale = false; desmontar?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase === "pagando", pagamento, token]);

  return (
    <section className="loja-prateleira" aria-labelledby="loja-lapis">
      <div className="loja-in">
        <div className="lapis-cartao">
          <LapisPixel className="lapis-desenho" />
          <div className="lapis-texto">
            <h2 id="loja-lapis">{LAPIS.nome}</h2>
            <p className="loja-lead">
              Dê um nome só seu a um mascotinho. Com o lápis guardado na conta, abra o app, vá em Perfil, Coleção, toque no
              lápis, escolha o mascote e escreva o nome. Cada lápis vale um nome.
            </p>
            <p className="abre-preco"><b>{preco(LAPIS.centavos)}</b><span>{teste ? "modo de teste: nada é cobrado" : "cartão, Pix, Apple Pay ou Google Pay"}</span></p>
            {erro ? <p className="abre-erro" role="alert">{erro}</p> : null}
            {!token ? (
              <div className="abre-sem-conta" role="status">
                <p><b>Você não está na sua conta.</b> O lápis fica guardado na sua conta do RONDO, a mesma do app.</p>
                <div className="abre-acoes"><a className="px-btn" href={ENTRAR_LOJA}>Entrar ou criar conta</a></div>
              </div>
            ) : fechada ? (
              <div className="abre-em-breve" role="status">
                <p><b>A loja abre em breve.</b> Por enquanto as compras estão fechadas.</p>
                <div className="abre-acoes"><button type="button" className="px-btn" disabled>Em breve</button></div>
              </div>
            ) : fase === "pagando" ? (
              <>
                <div className="compra-pagamento" ref={caixa} aria-label="Pagamento" />
                <div className="abre-acoes">
                  <button type="button" className="px-btn px-btn-escuro" onClick={() => { setPagamento(null); setFase("parado"); }}>Voltar</button>
                </div>
              </>
            ) : fase === "confirmando" || fase === "esperando" ? (
              <div className="abre-em-breve" role="status" aria-live="polite">
                {fase === "confirmando"
                  ? <p><b>Confirmando o pagamento...</b> Assim que a Stripe confirmar, o lápis entra na sua conta.</p>
                  : <p><b>O pagamento ainda não foi confirmado.</b> No Pix pode levar alguns minutos: o lápis entra na sua conta sozinho quando o pagamento cair.</p>}
              </div>
            ) : (
              <>
                {conta ? <p className="abre-quem">Vai para a conta <b>{rotuloDa(conta)}</b>. O pagamento é feito com segurança pela Stripe.</p> : null}
                <div className="abre-acoes">
                  <button type="button" className="px-btn" onClick={comprar} aria-disabled={fase === "abrindo" || undefined}>{fase === "abrindo" ? "Abrindo o pagamento..." : comprou ? "Comprar outro" : "Comprar"}</button>
                </div>
              </>
            )}
            {token ? (
              <p className="lapis-tenho" role="status" aria-live="polite">
                {comprou ? "Guardado. " : ""}Na sua conta: <b>{lapis}</b> lápis{lapis ? ". Use no app, em Perfil, Coleção." : "."}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
