/* O ícone do RONDO na tela inicial do celular abre o APP para quem já entrou na conta (2026-12-04, pedido do dono: "toda hora
   que eu entro ele entra no site, ao invés de entrar no app que eu já fiz o login").
   O ícone é criado a partir do site ("Adicionar à Tela de Início"), então ele abria sempre a página do site (/), e a pessoa
   tinha de tocar em "Abrir o app" toda vez. Agora, na ABERTURA pelo ícone, se há uma sessão guardada (o token "yy.token", o
   mesmo do app: src/lib/conta.ts), a página troca para /app antes de desenhar qualquer coisa.
   Como se sabe que veio do ícone: o site está rodando como app da tela inicial (navigator.standalone no iPhone, ou
   display-mode: standalone), ou o endereço traz ?tela=inicial (o start_url do manifesto, public/assets/icones/site-2.webmanifest).
   Só vale para a abertura: quem está no app e toca num link para o site fica no site (a página veio de um link do próprio
   endereço, ou a troca já aconteceu nesta sessão). Sem sessão guardada, o ícone abre o site, como antes.
   Aberto no navegador comum, sem ser pelo ícone, o site continua sendo o site, mesmo com a conta entrada.
   É um arquivo à parte porque a política de conteúdo do site só aceita scripts do próprio endereço. O nome tem número porque
   /assets fica um ano no cache: mudou o arquivo, mude o número aqui e no index.html. */
(function () {
  try {
    if (location.pathname.replace(/\/+$/, "") !== "") return;   // só a página principal
    var marcado = /(^|[?&])tela=inicial(&|$)/.test(location.search.slice(1));
    var comoApp = navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (marcado) history.replaceState(null, "", location.pathname + location.hash);   // o endereço fica limpo
    if (!marcado && !comoApp) return;
    /* veio de um link do próprio RONDO (ex.: do app para o site): a pessoa quis o site */
    if (document.referrer && document.referrer.indexOf(location.origin + "/") === 0) return;
    if (sessionStorage.getItem("rondo.abriu")) return;
    sessionStorage.setItem("rondo.abriu", "1");
    if (!localStorage.getItem("yy.token")) return;
    /* nada do site aparece enquanto o app chega; se a troca não acontecer em 5 s, o site volta a aparecer */
    var html = document.documentElement;
    html.style.visibility = "hidden";
    var mostrar = function () { html.style.visibility = ""; };
    setTimeout(mostrar, 5000);
    addEventListener("pageshow", function (e) { if (e.persisted) mostrar(); });
    location.replace("/app");
  } catch (e) { /* sem acesso ao armazenamento: o site abre como antes */ }
})();
