/* A tela de compra de um browniezinho (desde 2026-11-27, quando a loja passou a vender cada mascote separado, sem sorteio;
   antes era a abertura de pacote, LojaAbrir.tsx). Em pixel art, como a loja: o mascote escolhido grande, com a luz amarela
   girando atrás, a raridade, o nome, o número na coleção e o preço. Ao comprar, um clarão amarelo e a fanfarra da raridade, e
   o aviso de que ele foi guardado na conta. Quem pede menos movimento vê o resultado sem clarão.

   A conta: comprar pede a conta do RONDO, a mesma do app (lib/conta.ts). Sem conta, o "Comprar" mostra o aviso "Você não
   está na sua conta" e o botão "Entrar ou criar conta", que leva à tela do RONDIN do próprio site (/entrar). Depois de
   entrar, a pessoa volta para a loja com este mesmo mascote aberto de novo (`lembrarMascote`).
   O PAGAMENTO é pela Stripe (desde 2026-11-30), EMBUTIDO nesta janela (lib/stripeEmbutido.ts): "Comprar" monta ali mesmo o
   pagamento da Stripe (cartão, Pix com o QR code, Apple Pay, Google Pay, Link), sem sair do site. Quando ele termina, a tela
   passa a "confirmando" e pergunta ao servidor até o pedido ficar pago; aí vem o clarão e a fanfarra. Se a forma de
   pagamento precisar sair do site (raro), a pessoa volta para /loja?pedido=<id> e a tela abre de novo em "confirmando". Pix pode demorar: passado um tempo, ela avisa que o mascotinho chega sozinho quando o
   pagamento cair. Com a loja fechada, só a conta do dono compra, e só no modo de teste da Stripe (nada é cobrado). */
import { useCallback, useEffect, useRef, useState } from "react";
import { RARIDADES, TOTAL_MASCOTES, chaveDe, preco, type Mascote as Escolhido } from "../data/loja";
import { ErroApi, iniciarPagamento, verPedido, type MascoteDaConta } from "../lib/api";
import { contaRecusada, rotuloDa, useConta } from "../lib/conta";
import { clarao, recompensa } from "../lib/somLoja";
import { ENTRAR_LOJA } from "../lib/rotas";
import { montarPagamento } from "../lib/stripeEmbutido";
import { reduceMotion } from "../lib/util";
import { Estrelas, Mascote } from "./LojaPartes";

type Fase = "compra" | "comprando" | "pagando" | "confirmando" | "esperando" | "comprado";
type Pagamento = { pedido: number; segredo: string; chave: string };
/* o pedido que voltou da Stripe: o número e se a pessoa desistiu na página de pagamento */
export type VoltaDoPagamento = { pedido: number; cancelado: boolean };
const ESPERA_MS = 45_000;   // quanto tempo a tela espera a confirmação antes de dizer que o mascotinho chega sozinho (Pix)

/* o mascote que a pessoa ia comprar quando foi entrar na conta: de volta à loja, ele abre de novo (Loja.tsx) */
const LEMBRAR = "rondo.loja.mascote";
export const lembrarMascote = (chave: string) => { try { sessionStorage.setItem(LEMBRAR, chave); } catch { /* sem armazenamento */ } };
export function mascoteLembrado(): string | null {
  try { const c = sessionStorage.getItem(LEMBRAR); sessionStorage.removeItem(LEMBRAR); return c && /^\d-\d{1,2}$/.test(c) ? c : null; } catch { return null; }
}

const CERTO = "M7 1h1v1H7zM6 2h1v1H6zM5 3h1v1H5zM4 4h1v1H4zM3 5h1v1H3zM2 4h1v1H2zM1 3h1v1H1z";
const CLARAO_MS = 700;

/* `podeComprar`: a compra de mascotes está liberada (false = fechada até a venda abrir, para todas as contas; null = ainda
   não se sabe, e o servidor confere na compra). `tem`: quantos deste a conta já tem. */
export function LojaComprar({ mascote, tem = 0, aoFechar, aoGuardar, podeComprar = null, teste = false, volta = null }: {
  mascote: Escolhido | null; tem?: number; aoFechar: () => void; aoGuardar: (m: MascoteDaConta) => void; podeComprar?: boolean | null;
  teste?: boolean; volta?: VoltaDoPagamento | null;
}) {
  const [recusada, setRecusada] = useState(false);   // o servidor disse que a loja está fechada
  const fechada = podeComprar === false || recusada;
  const { token, conta } = useConta();
  const dialogo = useRef<HTMLDialogElement>(null);
  const principal = useRef<HTMLElement | null>(null);
  const marcarPrincipal = (el: HTMLElement | null) => { principal.current = el; };
  const [fase, setFase] = useState<Fase>("compra");
  const [atual, setAtual] = useState<Escolhido | null>(mascote);   // o último escolhido fica na tela enquanto o diálogo fecha
  const [quantos, setQuantos] = useState(0);   // depois da compra: quantos a conta tem agora
  const [clareando, setClareando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedindoConta, setPedindoConta] = useState(false);   // tocou em Comprar sem estar na conta
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);   // o pagamento embutido aberto nesta janela
  const [confirmar, setConfirmar] = useState<number | null>(null);      // o pedido pago aqui mesmo, esperando a confirmação
  const caixaPagamento = useRef<HTMLDivElement>(null);

  /* abrir e fechar junto com o mascote escolhido */
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (mascote) {
      setAtual(mascote); setFase(volta && !volta.cancelado ? "confirmando" : "compra"); setPedindoConta(false); setClareando(false);
      setErro(volta?.cancelado ? "Pagamento cancelado. Nada foi cobrado; dá para tentar de novo quando quiser." : "");
      setPagamento(null); setConfirmar(null);
      if (!d.open) d.showModal();
    } else {
      setPagamento(null); setConfirmar(null);
      if (d.open) d.close();
    }
  }, [mascote, volta]);

  /* o pagamento embutido: montado na caixa da janela enquanto a fase é "pagando"; terminado, passa a confirmar o pedido */
  useEffect(() => {
    const el = caixaPagamento.current;
    if (fase !== "pagando" || !pagamento || !el) return undefined;
    let vale = true;
    let desmontar: (() => void) | null = null;
    montarPagamento(pagamento.chave, pagamento.segredo, el, () => { if (vale) { setConfirmar(pagamento.pedido); setFase("confirmando"); } })
      .then((d) => { if (vale) desmontar = d; else d(); })
      .catch((e: Error) => { if (vale) { setFase("compra"); setPagamento(null); setErro(e.message); } });
    return () => { vale = false; desmontar?.(); };
  }, [fase, pagamento]);

  /* pago aqui (ou de volta da Stripe): pergunta pelo pedido a cada 2 s até ele ficar pago (ou até ESPERA_MS, e aí avisa que
     chega sozinho, como no Pix que demora) */
  const pedidoAlvo = confirmar ?? (volta && !volta.cancelado ? volta.pedido : null);
  useEffect(() => {
    if (!mascote || !pedidoAlvo || !token) return undefined;
    let vale = true;
    const fim = Date.now() + ESPERA_MS;
    const perguntar = async () => {
      try {
        const p = await verPedido(token, pedidoAlvo);
        if (!vale) return;
        if (p.status === "pago") {
          aoGuardar({ linha: p.linha ?? mascote.linha, coluna: p.coluna ?? mascote.coluna, raridade: mascote.raridade, quantidade: p.quantidade });
          setQuantos(p.quantidade);
          if (!reduceMotion) { setClareando(true); clarao(); window.setTimeout(() => setClareando(false), CLARAO_MS); }
          recompensa(mascote.raridade);
          setFase("comprado");
          return;
        }
        if (p.status !== "aberto") { setFase("compra"); setErro("O pagamento não foi concluído. Nada foi cobrado; dá para tentar de novo."); return; }
      } catch (e) {
        if (!vale) return;
        if (e instanceof ErroApi && e.status === 404) { setFase("compra"); return; }
      }
      if (Date.now() > fim) { setFase("esperando"); return; }
      window.setTimeout(() => { if (vale) void perguntar(); }, 2000);
    };
    void perguntar();
    return () => { vale = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mascote, pedidoAlvo, token]);

  /* o foco vai para a ação principal de cada etapa */
  useEffect(() => { if (mascote) principal.current?.focus({ preventScroll: true }); }, [fase, mascote, pedindoConta]);

  const comprar = useCallback(async () => {
    const m = atual;
    if (!m || fase === "comprando") return;
    setErro("");
    if (!token) { setPedindoConta(true); return; }   // sem conta: o aviso com o botão de entrar ou criar conta
    if (fechada) return;                              // loja fechada: o botão nem aparece, mas por garantia
    setFase("comprando");
    try {
      const r = await iniciarPagamento(token, m.linha, m.coluna);
      setPagamento({ pedido: r.pedido, segredo: r.client_secret, chave: r.chave });
      setFase("pagando");   // o pagamento da Stripe aparece nesta janela
    } catch (e) {
      const err = e instanceof ErroApi ? e : null;
      setFase("compra");
      if (err?.status === 401) { contaRecusada(); setPedindoConta(true); return; }   // a sessão venceu: entra de novo
      if (err?.status === 403 && /em breve/i.test(err.message)) { setRecusada(true); return; }   // a loja está fechada
      setErro(err?.message ?? "Não deu para comprar agora. Tente de novo.");
    }
  }, [atual, fase, token, fechada]);
  const fechar = () => dialogo.current?.close();

  const m = atual;
  const raridade = m ? RARIDADES[m.linha] : null;
  const rotulo = conta ? rotuloDa(conta) : "";

  return (
    <dialog
      ref={dialogo} className="abre compra" data-fase={fase} data-r={m?.raridade}
      aria-labelledby="abre-titulo" onClose={aoFechar}
      onClick={(e) => { if (e.target === e.currentTarget && fase !== "comprando" && fase !== "pagando") fechar(); }}
    >
      {m && raridade ? (
        <div className="abre-quadro">
          <button type="button" className="abre-fechar" aria-label="Fechar" onClick={fechar}>
            <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 0h1v1h1v1h1v1h1V2h1V1h1V0h1v2H7v1H6v1H5v1h1v1h1v1h1v2H7V8H6V7H5V6H4v1H3v1H2v1H1V7h1V6h1V5h1V4H3V3H2V2H1z" fill="currentColor" /></svg>
          </button>

          {/* o palco: a luz amarela girando atrás e o mascote em cima de um chão de grama */}
          <div className="abre-palco compra-palco">
            <i className="abre-raios" aria-hidden="true" />
            <i className="compra-chao" aria-hidden="true" />
            <Mascote key={chaveDe(m.linha, m.coluna)} linha={m.linha} coluna={m.coluna} className="abre-mascote" />
            {clareando ? <i className="compra-clarao" aria-hidden="true" /> : null}
          </div>

          <div className="abre-texto">
            <p className="abre-raridade" data-r={raridade.id}><Estrelas n={raridade.estrelas} />{raridade.nome}</p>
            <h2 id="abre-titulo">{m.nome}</h2>
            <p className="compra-numero">Nº {m.numero} de {TOTAL_MASCOTES}{tem ? <span> · na sua conta: {tem}</span> : null}</p>

            {fase === "pagando" ? (
              <>
                <p className="abre-preco"><b>{preco(m.centavos)}</b><span>{teste ? "modo de teste: nada é cobrado" : "pagamento seguro pela Stripe"}</span></p>
                {/* o pagamento da Stripe, montado aqui (lib/stripeEmbutido.ts) */}
                <div className="compra-pagamento" ref={caixaPagamento} aria-label="Pagamento" />
                <div className="abre-acoes">
                  <button type="button" className="px-btn px-btn-escuro" onClick={() => { setPagamento(null); setFase("compra"); }}>Voltar</button>
                </div>
              </>
            ) : fase === "confirmando" || fase === "esperando" ? (
              <div className="abre-em-breve" role="status" aria-live="polite">
                {fase === "confirmando"
                  ? <p><b>Confirmando o pagamento...</b> Só um instante: assim que a Stripe confirmar, o mascotinho entra na sua conta.</p>
                  : <p><b>O pagamento ainda não foi confirmado.</b> Se você pagou com Pix, pode levar alguns minutos: o mascotinho entra na sua conta sozinho quando o pagamento cair.</p>}
                <div className="abre-acoes">
                  <button type="button" className="px-btn px-btn-escuro" ref={marcarPrincipal} onClick={fechar}>Voltar à loja</button>
                </div>
              </div>
            ) : fase === "comprado" ? (
              <>
                <p className="abre-guardado" role="status">
                  <svg viewBox="0 0 9 7" shapeRendering="crispEdges" aria-hidden="true"><path d={CERTO} fill="currentColor" /></svg>
                  {quantos > 1 ? `Na sua conta: agora você tem ${quantos}` : rotulo ? `Guardado na conta ${rotulo}` : "Guardado na sua conta"}
                </p>
                <div className="abre-acoes">
                  <button type="button" className="px-btn" ref={marcarPrincipal} onClick={fechar}>Voltar à loja</button>
                </div>
              </>
            ) : (
              <>
                <p className="abre-preco"><b>{preco(m.centavos)}</b><span>{teste ? "modo de teste: nada é cobrado" : "cartão ou Pix"}</span></p>
                <p className="compra-sem-sorteio">Sem sorteio: vai para a sua conta exatamente este mascotinho.</p>
                {erro ? <p className="abre-erro" role="alert">{erro}</p> : null}
                {pedindoConta && !token ? (
                  /* sem conta: o aviso e o caminho para a tela do RONDIN do site; de volta, este mascote abre de novo */
                  <div className="abre-sem-conta" role="status">
                    <p><b>Você não está na sua conta.</b> Para levar um mascotinho, entre na sua conta do RONDO ou crie uma agora.</p>
                    <div className="abre-acoes">
                      <a className="px-btn" ref={marcarPrincipal} href={ENTRAR_LOJA} onClick={() => lembrarMascote(chaveDe(m.linha, m.coluna))}>Entrar ou criar conta</a>
                      <button type="button" className="px-btn px-btn-escuro" onClick={() => setPedindoConta(false)}>Voltar</button>
                    </div>
                  </div>
                ) : token && fechada ? (
                  /* com conta, mas a loja ainda não vende: nada de mascote de graça antes do pagamento existir */
                  <div className="abre-em-breve" role="status">
                    <p><b>A loja abre em breve.</b> Por enquanto as compras estão fechadas. Quando abrirem, é só voltar aqui e levar o seu mascotinho.</p>
                    <div className="abre-acoes">
                      <button type="button" className="px-btn" disabled>Em breve</button>
                      <button type="button" className="px-btn px-btn-escuro" ref={marcarPrincipal} onClick={fechar}>Voltar</button>
                    </div>
                  </div>
                ) : (
                  <>
                    {conta ? <p className="abre-quem">Vai para a conta <b>{rotulo}</b>. O pagamento é feito com segurança pela Stripe.</p> : null}
                    <div className="abre-acoes">
                      <button type="button" className="px-btn" ref={marcarPrincipal} onClick={comprar} aria-disabled={fase === "comprando" || undefined}>
                        {fase === "comprando" ? "Abrindo o pagamento..." : "Comprar"}
                      </button>
                      <button type="button" className="px-btn px-btn-escuro" onClick={fechar}>Voltar</button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
