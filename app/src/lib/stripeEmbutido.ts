/* O pagamento da Stripe dentro do próprio RONDO (Embedded Checkout), só no navegador. O servidor cria a sessão e devolve o
   client_secret e a chave publicável (backend/app/servicos/pagamento.py); aqui o Stripe.js é carregado de js.stripe.com (a Stripe
   pede que ele venha sempre de lá; liberado na CSP em vercel.json) e o pagamento é montado dentro de um elemento da tela.
   Só carrega quando a pessoa toca em Pagar: quem só olha não baixa nada da Stripe. */
const SCRIPT = 'https://js.stripe.com/endive/stripe.js';   // a versão do Stripe.js da mesma versão da API da conta

type Embutido = { mount: (el: HTMLElement) => void; destroy?: () => void; unmount?: () => void };
type StripeJs = { createEmbeddedCheckoutPage?: (o: object) => Promise<Embutido>; initEmbeddedCheckout?: (o: object) => Promise<Embutido> };
type JanelaComStripe = Window & { Stripe?: (chave: string) => StripeJs };

let carregando: Promise<void> | null = null;
function carregar(): Promise<void> {
  if ((window as JanelaComStripe).Stripe) return Promise.resolve();
  carregando ??= new Promise<void>((ok, falha) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { carregando = null; s.remove(); falha(new Error('Não deu para carregar o pagamento. Confira a internet e tente de novo.')); };
    document.head.appendChild(s);
  });
  return carregando;
}

/* monta o pagamento em `el`; `aoTerminar` roda quando ele é concluído ali mesmo. Devolve a função que desmonta. */
export async function montarPagamento(chave: string, segredo: string, el: HTMLElement, aoTerminar: () => void): Promise<() => void> {
  await carregar();
  const stripe = (window as JanelaComStripe).Stripe?.(chave);
  const criar = stripe?.createEmbeddedCheckoutPage ?? stripe?.initEmbeddedCheckout;
  if (!stripe || !criar) throw new Error('Não deu para abrir o pagamento.');
  const pagamento = await criar.call(stripe, { fetchClientSecret: async () => segredo, onComplete: aoTerminar });
  pagamento.mount(el);
  return () => { try { (pagamento.destroy ?? pagamento.unmount)?.call(pagamento); } catch { /* já desmontado */ } };
}
