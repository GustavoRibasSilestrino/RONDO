/* A tela de compra de um browniezinho (desde 2026-11-27, quando a loja passou a vender cada mascote separado, sem sorteio;
   antes era a abertura de pacote, LojaAbrir.tsx). Desde 2026-12-18 (pedido do dono: "igual ao design de quem possui ele dentro
   do app, só que para comprar") no desenho da tela do mascote do app (app/src/telas/perfil/TelaMascote.tsx): a tela toda na
   cor do mascote indo para o preto, um cartão grande e arredondado na cor dele, com a fotinha, o nome, a raridade e o número
   em cima, o mascote no meio com um brilho claro atrás, e embaixo a pílula de vidro (se a conta já tem este mascote). Abaixo
   do cartão, no lugar do nível, o preço e as ações em pílulas. (Antes, em pixel art, com a luz amarela girando atrás.) Ao comprar, um clarão amarelo e a fanfarra da raridade, e
   o aviso de que ele foi guardado na conta. Quem pede menos movimento vê o resultado sem clarão.

   A conta: comprar pede a conta do RONDO, a mesma do app (lib/conta.ts). Sem conta, o "Comprar" mostra o aviso "Você não
   está na sua conta" e o botão "Entrar ou criar conta", que leva à tela do RONDIN, no app (/app?conta=entrar&volta=loja). Depois de
   entrar, a pessoa volta para a loja com este mesmo mascote aberto de novo (`lembrarMascote`).
   O PAGAMENTO é pela Stripe (desde 2026-11-30), EMBUTIDO nesta janela (lib/stripeEmbutido.ts): "Comprar" monta ali mesmo o
   pagamento da Stripe (cartão, Pix com o QR code, Apple Pay, Google Pay, Link), sem sair do site. Quando ele termina, a tela
   passa a "confirmando" e pergunta ao servidor até o pedido ficar pago; aí vem o clarão e a fanfarra. Se a forma de
   pagamento precisar sair do site (raro), a pessoa volta para /loja?pedido=<id> e a tela abre de novo em "confirmando". Pix pode demorar: passado um tempo, ela avisa que o mascotinho chega sozinho quando o
   pagamento cair. Com a loja fechada, só a conta do dono compra, e só no modo de teste da Stripe (nada é cobrado). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RARIDADES, TOTAL_MASCOTES, chaveDe, preco, type Mascote as Escolhido } from "../data/loja";
import { ErroApi, iniciarPagamento, verPedido, type MascoteDaConta } from "../lib/api";
import { contaRecusada, rotuloDa, useConta } from "../lib/conta";
import { clarao, recompensa } from "../lib/somLoja";
import { ENTRAR_LOJA } from "../lib/rotas";
import { montarPagamento } from "../lib/stripeEmbutido";
import { corDoMascote, misturar, paletaDoCartao } from "../lib/corMascote";
import { reduceMotion, vars } from "../lib/util";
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

const CLARAO_MS = 700;
/* desde 2026-12-21 (pedido do dono) os mascotinhos NÃO são vendidos: só se ganha cumprindo missões no app. A janela mostra o
   mascote e diz como conquistar; o caminho de compra pela Stripe fica no código, desligado, caso um dia volte. */
const SO_MISSOES = true;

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
  /* as cores da tela, as mesmas da tela do mascote do app: o fundo e o cartão na cor do mascote */
  const cores = useMemo(() => {
    if (!m || !raridade) return undefined;
    const cor = corDoMascote(chaveDe(m.linha, m.coluna), "#7b3fd0");
    const p = paletaDoCartao(cor);
    return vars({
      "--cm-cor": cor, "--cm-borda": p.borda, "--cm-texto": p.texto, "--cm-texto2": p.texto2, "--cm-vidro": p.vidro, "--cm-traco": p.traco,
      "--cm-fundo1": misturar(cor, "#000000", 0.48), "--cm-fundo2": misturar(cor, "#000000", 0.86), "--cm-foto": misturar(cor, "#ffffff", 0.78),
    });
  }, [m, raridade]);

  const pilula = fase === "comprado"
    ? (quantos > 1 ? `Agora você tem ${quantos}` : "Guardado na sua conta")
    : tem ? `Você já tem ${tem}` : "Ainda não é seu";

  return (
    <dialog
      ref={dialogo} className="abre compra cm" data-fase={fase} data-r={m?.raridade} style={cores}
      aria-labelledby="abre-titulo" onClose={aoFechar}
      onClick={(e) => { if (e.target === e.currentTarget && fase !== "comprando" && fase !== "pagando") fechar(); }}
    >
      {m && raridade ? (
        <div className="cm-coluna">
          {/* o cartão do mascote, com as duas folhas empilhadas por baixo (como no app) */}
          <div className="cm-pilha">
            <div className="cm-cartao">
              <i className="cm-brilho" aria-hidden="true" />
              <div className="cm-palco">
                <Mascote key={chaveDe(m.linha, m.coluna)} linha={m.linha} coluna={m.coluna} className="cm-mascote" />
                {clareando ? <i className="compra-clarao" aria-hidden="true" /> : null}
              </div>

              {/* em cima: a fotinha e o nome */}
              <div className="cm-topo">
                <span className="cm-foto" aria-hidden="true"><Mascote linha={m.linha} coluna={m.coluna} /></span>
                <div className="cm-nome">
                  <h2 id="abre-titulo">{m.nome}</h2>
                  <p><Estrelas n={raridade.estrelas} />{raridade.nome} · Nº {m.numero} de {TOTAL_MASCOTES}</p>
                </div>
                <button type="button" className="cm-redondo" aria-label="Fechar" onClick={fechar}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              </div>

              {/* embaixo: se ela já tem este mascote (ou, depois da compra, quantos tem agora) */}
              <p className="cm-pilula" role={fase === "comprado" ? "status" : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.9" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="1.9" /></svg>
                {pilula}
              </p>
            </div>
          </div>

          {/* o preço e as ações, no lugar do nível e das ações da tela do app */}
          <div className="cm-painel">
            {/* só no computador: o nome grande no topo do painel (o h2 do cartão continua sendo o título da janela) */}
            <div className="cm-cabeca" aria-hidden="true">
              <p><Estrelas n={raridade.estrelas} />{raridade.nome} · Nº {m.numero} de {TOTAL_MASCOTES}</p>
              <strong>{m.nome}</strong>
            </div>
            {fase === "pagando" ? (
              <>
                <p className="cm-preco"><b>{preco(m.centavos)}</b><span>{teste ? "modo de teste: nada é cobrado" : "pagamento seguro pela Stripe"}</span></p>
                {/* o pagamento da Stripe, montado aqui (lib/stripeEmbutido.ts) */}
                <div className="compra-pagamento" ref={caixaPagamento} aria-label="Pagamento" />
                <div className="cm-acoes">
                  <button type="button" className="cm-btn cm-btn-vidro" onClick={() => { setPagamento(null); setFase("compra"); }}>Voltar</button>
                </div>
              </>
            ) : fase === "confirmando" || fase === "esperando" ? (
              <div className="abre-em-breve" role="status" aria-live="polite">
                {fase === "confirmando"
                  ? <p><b>Confirmando o pagamento...</b> Só um instante: assim que a Stripe confirmar, o mascotinho entra na sua conta.</p>
                  : <p><b>O pagamento ainda não foi confirmado.</b> Se você pagou com Pix, pode levar alguns minutos: o mascotinho entra na sua conta sozinho quando o pagamento cair.</p>}
                <div className="cm-acoes">
                  <button type="button" className="cm-btn cm-btn-vidro" ref={marcarPrincipal} onClick={fechar}>Voltar à loja</button>
                </div>
              </div>
            ) : fase === "comprado" ? (
              <>
                <p className="cm-texto">{rotulo ? <>Guardado na conta <b>{rotulo}</b>. </> : null}No app, ele aparece em Perfil, Coleção.</p>
                <div className="cm-acoes">
                  <button type="button" className="cm-btn" ref={marcarPrincipal} onClick={fechar}>Voltar à loja</button>
                </div>
              </>
            ) : SO_MISSOES ? (
              <>
                <p className="cm-texto"><b>Conquistado nas missões.</b> Este mascotinho não está à venda: você ganha cumprindo as missões de treino no app do RONDO.</p>
                <div className="cm-acoes">
                  <a className="cm-btn" ref={marcarPrincipal} href="/app">Ver as missões no app</a>
                  <button type="button" className="cm-btn cm-btn-vidro" onClick={fechar}>Voltar</button>
                </div>
              </>
            ) : (
              <>
                <p className="cm-preco"><b>{preco(m.centavos)}</b><span>{teste ? "modo de teste: nada é cobrado" : "cartão ou Pix"}</span></p>
                <p className="cm-texto">Sem sorteio: vai para a sua conta exatamente este mascotinho.</p>
                {erro ? <p className="abre-erro" role="alert">{erro}</p> : null}
                {pedindoConta && !token ? (
                  /* sem conta: o aviso e o caminho para a tela do RONDIN do site; de volta, este mascote abre de novo */
                  <div className="abre-sem-conta" role="status">
                    <p><b>Você não está na sua conta.</b> Para levar um mascotinho, entre na sua conta do RONDO ou crie uma agora.</p>
                    <div className="cm-acoes">
                      <a className="cm-btn" ref={marcarPrincipal} href={ENTRAR_LOJA} onClick={() => lembrarMascote(chaveDe(m.linha, m.coluna))}>Entrar ou criar conta</a>
                      <button type="button" className="cm-btn cm-btn-vidro" onClick={() => setPedindoConta(false)}>Voltar</button>
                    </div>
                  </div>
                ) : token && fechada ? (
                  /* com conta, mas a loja ainda não vende: nada de mascote de graça antes do pagamento existir */
                  <div className="abre-em-breve" role="status">
                    <p><b>A loja abre em breve.</b> Por enquanto as compras estão fechadas. Quando abrirem, é só voltar aqui e levar o seu mascotinho.</p>
                    <div className="cm-acoes">
                      <button type="button" className="cm-btn" disabled>Em breve</button>
                      <button type="button" className="cm-btn cm-btn-vidro" ref={marcarPrincipal} onClick={fechar}>Voltar</button>
                    </div>
                  </div>
                ) : (
                  <>
                    {conta ? <p className="cm-texto cm-quem">Vai para a conta <b>{rotulo}</b>. O pagamento é feito com segurança pela Stripe.</p> : null}
                    <div className="cm-acoes">
                      <button type="button" className="cm-btn" ref={marcarPrincipal} onClick={comprar} aria-disabled={fase === "comprando" || undefined}>
                        {fase === "comprando" ? "Abrindo o pagamento..." : `Comprar por ${preco(m.centavos)}`}
                      </button>
                      <button type="button" className="cm-btn cm-btn-vidro" onClick={fechar}>Voltar</button>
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
