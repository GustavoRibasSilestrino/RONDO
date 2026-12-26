import { StrictMode, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AvisoCookies } from "./components/AvisoCookies";
import { PAGINAS_LEGAIS } from "./components/Legal";
import { interceptarLinks, primeiraTela, rolagemGuardada, useRota } from "./lib/navegar";
/* fontes servidas pelo próprio site (só o alfabeto latino): nenhuma chamada ao Google, nenhum IP de visitante enviado a terceiros */
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource-variable/archivo/wght.css";   // o título da primeira tela, no estilo do Fitfolio (2026-12-18)
import "@fontsource/caveat/latin-500.css";          // a palavra escrita à mão no mesmo título
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import "./styles/menu.css";
import "./styles/nav-mobile.css";
import "./styles/day.css";
import "./styles/recado.css";
import "./styles/fit.css";
import "./styles/streak.css";
import "./styles/mobile.css";
import "./styles/responsive.css";
import "./styles/cadastro.css";
import "./styles/legal.css";
import "./styles/hero.css";
import "./styles/acabamento.css";
import "./styles/cenas.css";
import "./styles/rondin.css";
import "./styles/botoes.css";
import "./styles/vidro.css";
import "./styles/treinos.css";
import "./styles/mascote.css";
import "./styles/suporte.css";
import "./styles/verde.css";   // verde só nos botões e no menu (2026-11-26); por último, para valer sobre os outros
import "./styles/nav-vidro.css";   // a barra de cima em vidro líquido (2026-12-04), sobre o verde
import "./styles/limpo.css";   // o site limpo (2026-12-21): por último, por cima de tudo
import "./styles/parado.css";   // sem movimento de entrada nem efeitos nos botões (2026-12-21): o último de todos
import { acordarServidor } from "./lib/api";
import { pararAlturaDaTela } from "./lib/alturaTela";

/* sem zoom de pinça: o Safari do iPhone ignora o user-scalable=no do index.html, mas respeita cancelar o gesto
   (esses eventos só existem no Safari) */
for (const ev of ["gesturestart", "gesturechange"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });

/* a altura da tela parada no celular: a barra do navegador que some ao descer não dá mais zoom nas telas */
pararAlturaDaTela();

/* não existe mais loja no site (saiu em 2026-12-21, pedido do dono): quem abrir um link antigo de /loja cai na página principal */
const naLoja = /^\/loja\/?$/.test(location.pathname);
if (naLoja) location.replace("/");

/* as páginas legais têm endereço próprio (/privacidade, /termos...) e abrem como página comum */
const legal = PAGINAS_LEGAIS[location.pathname.replace(/\/+$/, "") || "/"];
if (legal) document.title = `${legal.titulo} · RONDO`;
const TITULO = document.title;

/* A página principal (/) e a passagem de /entrar para o app (lib/navegar.ts cuida da troca de tela sem recarregar). */
function Telas() {
  const rota = useRota();
  /* ao trocar de tela: o título e a rolagem (no topo, ou onde estava, ao voltar) */
  useLayoutEffect(() => {
    if (rota === "/") document.title = TITULO;
    if (primeiraTela()) return;
    const ancora = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    if (ancora) ancora.scrollIntoView({ behavior: "instant", block: "start" });
    else window.scrollTo({ top: rolagemGuardada(), behavior: "instant" });
  }, [rota]);
  /* a tela antiga de entrar do site saiu (2026-12-18): /entrar leva para a tela nova do RONDIN, no app, no mesmo modo */
  if (rota === "/entrar") {
    const q = new URLSearchParams(window.location.search);
    window.location.replace(`/app?conta=${q.get("modo") === "criar" ? "criar" : "entrar"}`);
    return null;
  }
  return <App />;
}

/* as páginas legais abertas já numa seção (/termos#divulgacao, /privacidade#cookies): o navegador procura a seção antes de a página
   existir, então quem leva até ela é o site, assim que ela é montada */
function PaginaLegal({ Comp }: { Comp: React.ComponentType }) {
  useLayoutEffect(() => {
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: "instant", block: "start" });
  }, []);
  return <Comp />;
}

if (!legal) interceptarLinks();
acordarServidor();   // o app vai precisar dele daqui a pouco (lib/api.ts)

const raiz = document.getElementById("root")!;
const montar = () => createRoot(raiz).render(
  <StrictMode>
    <a className="pular" href="#conteudo">Pular para o conteúdo</a>
    {legal ? <PaginaLegal Comp={legal.Comp} /> : <Telas />}
    <AvisoCookies />
  </StrictMode>,
);

/* Na página principal, o index.html já pôs a casca do topo (a foto) no lugar (public/assets/casca-1.js). Montar o site leva
   uns 100 a 200 ms com a thread ocupada, e o navegador só desenha depois: sem esperar, a casca nunca chegava a aparecer e a
   tela ficava preta até o site inteiro estar pronto (medido em 2026-11-19: primeira pintura aos 300 ms, com tudo em cache).
   Por isso o site espera o navegador desenhar um quadro com a casca e monta logo em seguida (o setTimeout dentro do
   requestAnimationFrame roda assim que esse quadro é entregue, sem esperar o próximo). O prazo de 150 ms é para a aba aberta
   em segundo plano, onde o navegador não desenha quadros: lá o site monta do mesmo jeito. */
if (naLoja) {
  /* a página vai trocar para /: não monta nada antes */
} else if (raiz.querySelector(":scope > .hero[aria-hidden]")) {
  let feito = false;
  const umaVez = () => { if (!feito) { feito = true; montar(); } };
  requestAnimationFrame(() => setTimeout(umaVez, 0));
  setTimeout(umaVez, 150);
} else {
  montar();
}
