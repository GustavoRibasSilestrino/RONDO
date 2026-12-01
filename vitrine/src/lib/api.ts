/* Cliente da API do RONDO. A URL vem de VITE_API_URL (definida em .env.production). */
import type { Raridade } from "../data/loja";

export const API = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

export class ErroApi extends Error {
  readonly status: number;   // a resposta do servidor (0 = sem resposta)
  readonly doisFatores: boolean;   // a senha está certa e a conta tem verificação em duas etapas: falta o código
  constructor(mensagem: string, status = 0, doisFatores = false) { super(mensagem); this.status = status; this.doisFatores = doisFatores; }
}

/* Um identificador aleatório deste navegador, para o servidor avisar por e-mail quando a conta entra por um aparelho novo.
   A mesma chave que a versão web do app usa (o app fica no mesmo endereço, em /app): site e app no mesmo navegador contam
   como um aparelho só. Não identifica a pessoa e não é segredo (o servidor guarda só um hash). */
export function idDoAparelho(): string | undefined {
  try {
    let id = localStorage.getItem("yy.aparelho");
    if (!id) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      id = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("yy.aparelho", id);
    }
    return id;
  } catch {
    return undefined;   // sem armazenamento (aba anônima bloqueada): segue sem
  }
}

/* o servidor pede o código da verificação em duas etapas com 401 e {"detail": {"dois_fatores": true, "mensagem": "..."}} */
function pedidoDeCodigo(detail: unknown): string | null {
  const d = detail as { dois_fatores?: boolean; mensagem?: string } | null;
  return d && typeof d === "object" && !Array.isArray(d) && d.dois_fatores ? (d.mensagem || "Digite o código do aplicativo autenticador.") : null;
}

/* O servidor do plano grátis do Render dorme depois de 15 minutos parado e leva de 30 a 60 s para acordar: era isso que deixava
   o "Entrar" do app tão lento (2026-11-17). O site o acorda assim que a página abre: enquanto a pessoa lê o site e assiste à
   apresentação do RONDIN, ele já está ligando. A resposta não importa; falhar não faz mal. */
export function acordarServidor(): void {
  try { void fetch(`${API}/saude`, { cache: "no-store" }).catch(() => {}); } catch { /* sem rede: nada a fazer */ }
}

async function enviar<T>(caminho: string, corpo: unknown): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(`${API}${caminho}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão. Tente de novo em instantes.");
  }
  if (resp.status === 409) throw new ErroApi("Já existe um cadastro com esses dados.");
  if (resp.status === 422) {
    // o servidor explica o que faltou (ex.: aceite dos termos, autorização do responsável)
    let msg = "Confira os dados e tente de novo.";
    try {
      const d = (await resp.json()) as { detail?: { msg?: string }[] | string };
      const m = typeof d.detail === "string" ? d.detail : d.detail?.[0]?.msg;
      if (m) msg = m.replace(/^Value error, /, "");
    } catch { /* resposta sem corpo */ }
    throw new ErroApi(msg);
  }
  if (!resp.ok) throw new ErroApi("Não foi possível enviar agora. Tente de novo.");
  return resp.json() as Promise<T>;
}

export type NovaConta = {
  nome: string; email: string; senha: string; nascimento: string;
  aceita_termos: boolean; aceita_privacidade: boolean; marketing: boolean;
  responsavel: { nome: string; email: string; autoriza: boolean } | null;
  origem: "site";
};
export const criarConta = (d: NovaConta) =>
  enviar<{ email: string; nome: string }>("/auth/cadastro", d);

export const cadastrarProfissional = (d: {
  nome: string; email: string; tipo: "CRN" | "CREF"; registro: string; uf: string; aceita_termos: boolean; aceita_privacidade: boolean;
}) =>
  enviar<{ status: string }>("/profissionais", d);

/* excluir a conta pelo site (sem o app): entra com e-mail e senha e apaga tudo no servidor */
export async function excluirConta(email: string, senha: string, codigo?: string): Promise<void> {
  let r: Response;
  try {
    /* com o identificador deste navegador, como nos outros logins do site: sem ele, quem excluía a conta no mesmo navegador
       em que já entrava recebia antes um e-mail de "Entrada nova na sua conta" (2026-11-27) */
    r = await fetch(`${API}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, senha, aparelho: idDoAparelho(), ...(codigo ? { codigo } : {}) }) });
  } catch {
    throw new ErroApi("Sem conexão. Tente de novo em instantes.");
  }
  if (r.status === 401) {
    let det: unknown = null;
    try { det = ((await r.json()) as { detail?: unknown }).detail; } catch { /* sem corpo */ }
    const pede = pedidoDeCodigo(det);
    throw pede ? new ErroApi(pede, 401, true) : new ErroApi("E-mail ou senha incorretos.");
  }
  if (!r.ok) throw new ErroApi("Não foi possível entrar agora. Tente de novo.");
  const { token } = (await r.json()) as { token: string };
  try {
    r = await fetch(`${API}/me`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ senha, ...(codigo ? { codigo } : {}) }),   // com a verificação em duas etapas, o mesmo código vale aqui
    });
  } catch {
    throw new ErroApi("Sem conexão. Tente de novo em instantes.");
  }
  if (!r.ok) {
    let det = "";
    try { const d = (await r.json()) as { detail?: unknown }; if (typeof d.detail === "string") det = d.detail; } catch { /* sem corpo */ }
    throw new ErroApi(det || "Não foi possível excluir agora. Tente de novo ou escreva para o nosso e-mail.", r.status);
  }
}

/* ---------- chamadas com a resposta do servidor em português ----------
   O servidor explica o que deu errado em `detail` (texto, ou a lista do Pydantic quando um campo não passa). */
const CAMPO: Record<string, string> = {
  email: "Confira o e-mail.",
  senha: "A senha precisa ter pelo menos 8 caracteres.",
  nome: "O nome precisa ter pelo menos 2 letras.",
  nascimento: "Confira a data de nascimento.",
};

async function chamar<T>(metodo: "GET" | "POST", caminho: string, corpo?: unknown, token?: string | null): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${API}${caminho}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(corpo ? { "Content-Type": "application/json" } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi("Sem conexão. Confira a internet e tente de novo.");
  }
  if (r.ok) return r.json() as Promise<T>;
  let msg = "Não deu agora. Tente de novo em instantes.";
  try {
    const d = (await r.json()) as { detail?: string | { loc?: (string | number)[]; msg?: string }[] };
    const pede = r.status === 401 ? pedidoDeCodigo(d.detail) : null;
    if (pede) throw new ErroApi(pede, 401, true);
    if (typeof d.detail === "string") msg = d.detail;
    else if (Array.isArray(d.detail) && d.detail[0]) {
      const loc = d.detail[0].loc ?? [];
      const campo = String(loc[loc.length - 1] ?? "");
      msg = CAMPO[campo] ?? (d.detail[0].msg ?? msg).replace(/^Value error, /, "");
    }
  } catch (e) { if (e instanceof ErroApi) throw e; /* resposta sem corpo */ }
  if (r.status === 429 && msg.startsWith("Não deu")) msg = "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  if (r.status === 503) msg = "Esse jeito de entrar ainda não está disponível. Use o e-mail e a senha.";
  throw new ErroApi(msg, r.status);
}

/* ---------- entrar e criar conta pelo site (a tela do RONDIN, components/Entrar.tsx) ---------- */
export type ContaLogada = { email: string; nome: string; arroba: string | null; foto: string | null; papel?: string; pro?: boolean; token: string };
export type Responsavel = { nome: string; email: string; autoriza: boolean };
export type DadosDoCadastro = { nascimento: string; aceita_termos: boolean; aceita_privacidade: boolean; marketing: boolean; responsavel: Responsavel | null };

export const entrarComSenha = (email: string, senha: string, codigo?: string) =>
  chamar<ContaLogada>("POST", "/auth/login", { email, senha, aparelho: idDoAparelho(), ...(codigo ? { codigo } : {}) });
export const cadastrarPeloSite = (d: DadosDoCadastro & { nome: string; email: string; senha: string }) =>
  chamar<ContaLogada>("POST", "/auth/cadastro", { ...d, origem: "site", aparelho: idDoAparelho() });

/* Google: quem já tem conta entra direto; na primeira vez, falta a data de nascimento e o aceite (segunda etapa) */
export type RespostaGoogle = { precisa_cadastro: boolean; login: ContaLogada | null; token_social: string | null; nome: string | null; email: string | null };
export const entrarComGoogle = (idToken: string) => chamar<RespostaGoogle>("POST", "/auth/google", { id_token: idToken, aparelho: idDoAparelho() });
export const concluirCadastroGoogle = (d: DadosDoCadastro & { token_social: string; nome: string | null }) =>
  chamar<ContaLogada>("POST", "/auth/social/cadastro", { ...d, origem: "site", aparelho: idDoAparelho() });

/* "Não foi você? Proteger minha conta" (o botão dos avisos de segurança por e-mail): tira a conta de todos os aparelhos */
export const protegerConta = (token: string) => chamar<{ status: string }>("POST", "/auth/proteger", { token });

/* ---------- suporte (backend/app/rotas/suporte.py): a mensagem vai para a equipe RONDO ---------- */
export type AssuntoSuporte = "problema" | "conta" | "loja" | "dados" | "denuncia" | "sugestao" | "reclamacao" | "outro";
export const enviarSuporte = (d: { assunto: AssuntoSuporte; mensagem: string; email?: string; nome?: string }, token: string | null) =>
  chamar<{ status: string }>("POST", "/suporte", d, token);

/* ---------- loja de mascotinhos de treino (backend/app/rotas/loja.py) ----------
   Comprar e ver a coleção pedem a conta (o token da sessão, o mesmo do app; ver lib/conta.ts). */
export type MascoteDaConta = { linha: number; coluna: number; raridade: Raridade; quantidade: number; nome?: string | null };

/* compra o mascote escolhido (desde 2026-11-27 a loja vende cada um separado, sem sorteio): ele já vai para a conta */
export const comprarMascote = (token: string, linha: number, coluna: number) => chamar<MascoteDaConta>("POST", "/loja/comprar", { linha, coluna }, token);
/* a coleção e o que a conta pode comprar: o lápis (fechado, só o dono compra) e os mascotes (fechados para todos até a venda abrir) */
export const minhaColecao = (token: string) => chamar<{ total: number; mascotes: MascoteDaConta[]; pode_comprar?: boolean; pode_comprar_mascote?: boolean; lapis?: number; pagamento_teste?: boolean }>("GET", "/loja/colecao", undefined, token);

/* o pagamento pela Stripe (desde 2026-11-30; backend/app/servicos/pagamento.py): começar a compra devolve a página de pagamento
   da Stripe; de volta ao site (/loja?pedido=<id>), a loja pergunta como está o pedido até ele ficar pago */
export type StatusPedido = "aberto" | "pago" | "falhou" | "vencido";
/* a loja está vendendo de verdade? (público; o site tira o aviso de "prévia" quando ela abre) */
export const estadoDaLoja = () => chamar<{ aberta: boolean }>("GET", "/loja/estado");
export const iniciarPagamento = (token: string, linha: number, coluna: number) => chamar<{ pedido: number; client_secret: string; chave: string }>("POST", "/loja/checkout", { linha, coluna }, token);
export const iniciarPagamentoLapis = (token: string) => chamar<{ pedido: number; client_secret: string; chave: string }>("POST", "/loja/checkout-lapis", undefined, token);
export type Pedido = { id: number; status: StatusPedido | "reembolsado" | "contestado"; item: "mascote" | "lapis"; linha: number | null; coluna: number | null; quantidade: number };
export const verPedido = (token: string, pedido: number) => chamar<Pedido>("GET", `/loja/pedido/${pedido}`, undefined, token);

/* pergunta pelo pedido a cada 2 s até ele sair de "aberto" ou o tempo acabar (null: ainda aberto, como o Pix que demora) */
export async function esperarPedido(token: string, pedido: number, ms = 45_000, vivo: () => boolean = () => true): Promise<Pedido | null> {
  const fim = Date.now() + ms;
  while (vivo()) {
    try {
      const p = await verPedido(token, pedido);
      if (p.status !== "aberto") return p;
    } catch (e) {
      if (e instanceof ErroApi && e.status === 404) return null;
    }
    if (Date.now() > fim) return null;
    await new Promise((ok) => window.setTimeout(ok, 2000));
  }
  return null;
}

/* o lápis (desde 2026-11-19): comprado aqui, fica guardado na conta; no app, na aba Coleção, dá um nome próprio a um mascote */
export const comprarLapis = (token: string) => chamar<{ lapis: number }>("POST", "/loja/lapis", undefined, token);
