/* O pagamento EMBUTIDO da Stripe (Embedded Checkout), dentro da janela de compra da loja (desde 2026-11-30, pedido do dono:
   pagar sem sair do site). O servidor cria a sessão no modo embedded_page e devolve o client_secret e a chave publicável
   (backend/app/servicos/pagamento.py); aqui o Stripe.js é carregado de js.stripe.com (a Stripe pede que ele venha sempre de
   lá, nunca copiado para o site; liberado na CSP em vercel.json) e o pagamento é montado dentro de um elemento da página.
   Só carrega quando a pessoa toca em Comprar: quem só olha a loja não baixa nada da Stripe. */

const SCRIPT = "https://js.stripe.com/endive/stripe.js";   // a versão do Stripe.js da mesma versão da API da conta

type Embutido = { mount: (el: HTMLElement) => void; destroy?: () => void; unmount?: () => void };
type StripeJs = { createEmbeddedCheckoutPage?: (o: object) => Promise<Embutido>; initEmbeddedCheckout?: (o: object) => Promise<Embutido> };
declare global { interface Window { Stripe?: (chave: string) => StripeJs } }

let carregando: Promise<void> | null = null;
function carregar(): Promise<void> {
  if (window.Stripe) return Promise.resolve();
  carregando ??= new Promise<void>((ok, falha) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { carregando = null; falha(new Error("Não deu para carregar o pagamento. Confira a internet e tente de novo.")); };
    document.head.appendChild(s);
  });
  return carregando;
}

/* monta o pagamento em `el`; `aoTerminar` roda quando ele é concluído ali mesmo. Devolve a função que desmonta. */
export async function montarPagamento(chave: string, segredo: string, el: HTMLElement, aoTerminar: () => void): Promise<() => void> {
  await carregar();
  if (!window.Stripe) throw new Error("Não deu para carregar o pagamento.");
  const stripe = window.Stripe(chave);
  const opcoes = { fetchClientSecret: async () => segredo, onComplete: aoTerminar };
  const criar = stripe.createEmbeddedCheckoutPage ?? stripe.initEmbeddedCheckout;
  if (!criar) throw new Error("Não deu para abrir o pagamento.");
  const pagamento = await criar.call(stripe, opcoes);
  pagamento.mount(el);
  return () => { try { (pagamento.destroy ?? pagamento.unmount)?.call(pagamento); } catch { /* já desmontado */ } };
}
