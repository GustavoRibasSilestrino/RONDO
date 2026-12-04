import { useEffect, useRef, useState } from "react";
import { MENU } from "../data/menu";
import { SECTIONS, type Sec } from "../data/sections";
import { goMoment } from "../lib/bus";
import { rotuloDa, sair, useConta } from "../lib/conta";
import { APP, APP_CRIAR, APP_ENTRAR } from "../lib/rotas";
import { reduceMotion, vars } from "../lib/util";
import { ContaMenu, FotoDaConta } from "./Conta";
import { TendaBotao } from "./LojaPartes";
import { Btn, Nome } from "./ui";

/* ---------- menu com painéis (abre ao passar o mouse, só em tela larga) ---------- */
/* o painel começa na borda esquerda do item; se não couber à direita, é empurrado para dentro da tela */
function posicionar(item: HTMLElement) {
  const mega = item.querySelector<HTMLElement>(".mega");
  if (!mega) return;
  const largura = Math.min(700, innerWidth - 32);
  const esquerda = item.getBoundingClientRect().left;
  const ajustada = Math.max(16, Math.min(esquerda, innerWidth - largura - 16));
  mega.style.setProperty("--mx", `${(ajustada - esquerda).toFixed(1)}px`);
}

/* ---------- a lente de vidro líquido (desde 2026-12-04, pedido do dono, a partir de vídeos do "Liquid Glass" do iPhone) ----------
   Uma bolha de vidro dentro da barra: fica parada sobre a opção da parte da página que está na tela e escorrega, esticando como
   líquido, até a opção sob o mouse (ou com o foco do teclado). Ao apertar, ela incha um pouco. */
/* a opção do menu que corresponde à seção na tela: a última opção que vem antes dela na página (-1 no começo da página) */
function opcaoDaSecao(secao: number): number {
  let achada = -1;
  for (let i = 0; i <= secao; i++) {
    const j = MENU.findIndex((m) => m.href === SECTIONS[i]?.href);
    if (j >= 0) achada = j;
  }
  return achada;
}

function useLente(current: number) {
  const links = useRef<HTMLElement>(null);
  const lente = useRef<HTMLSpanElement>(null);
  const sobre = useRef<HTMLElement | null>(null);   // a opção sob o mouse ou com o foco
  const secao = useRef(current);
  secao.current = current;
  const repouso = () => {
    const i = opcaoDaSecao(secao.current);
    return i >= 0 ? links.current?.querySelectorAll<HTMLElement>(".nav-item")[i] ?? null : null;
  };

  const mover = (alvo: HTMLElement | null, esticar = true) => {
    const l = lente.current, nav = links.current;
    if (!l || !nav) return;
    nav.querySelectorAll(".nav-item.na-lente").forEach((el) => { if (el !== alvo) el.classList.remove("na-lente"); });
    if (!alvo) { l.classList.remove("ativa"); return; }
    alvo.classList.add("na-lente");
    const t = alvo.querySelector<HTMLElement>(".nav-trigger") ?? alvo;
    const x = alvo.offsetLeft + t.offsetLeft, w = t.offsetWidth;
    const estava = l.classList.contains("ativa");
    const antes = parseFloat(l.style.getPropertyValue("--lx")) || 0;
    if (!estava) l.classList.add("sem-transicao");   // aparece já no lugar, sem viajar desde a ponta
    l.style.setProperty("--lx", `${x}px`);
    l.style.setProperty("--lw", `${w}px`);
    if (!estava) { void l.offsetWidth; l.classList.remove("sem-transicao"); l.classList.add("ativa"); }
    else if (esticar && Math.abs(antes - x) > 4 && !reduceMotion) {
      /* o "líquido": estica na direção do movimento e assenta com um balanço */
      l.animate(
        [{ transform: "scale(1, 1)" }, { transform: "scale(1.16, .82)", offset: .35 }, { transform: "scale(.96, 1.05)", offset: .72 }, { transform: "scale(1, 1)" }],
        { duration: 560, easing: "cubic-bezier(.3, .7, .4, 1)" },
      );
    }
  };

  /* a seção na tela mudou (ou a página carregou): a lente vai para a opção dela, se ninguém estiver com o mouse no menu */
  useEffect(() => { if (!sobre.current) mover(repouso()); }, [current]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* as letras carregam e a janela muda de tamanho: medir de novo */
  useEffect(() => {
    const nav = links.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => mover(sobre.current ?? repouso(), false));
    ro.observe(nav);
    void document.fonts?.ready.then(() => mover(sobre.current ?? repouso(), false));
    return () => ro.disconnect();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const entrar = (item: HTMLElement) => { sobre.current = item; mover(item); };
  const sair = () => { sobre.current = null; lente.current?.classList.remove("apertada"); mover(repouso()); };
  const props = {
    ref: links,
    onPointerLeave: sair,
    onBlurCapture: (e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) sair(); },
    onPointerDown: () => lente.current?.classList.add("apertada"),
    onPointerUp: () => lente.current?.classList.remove("apertada"),
  };
  return { props, lente, entrar };
}

/* ---------- celular e tablet: menu de tela cheia aberto pelos três riscos ---------- */
const LINKS = SECTIONS.filter((s) => s.href !== "#entrar");

function MobileMenu({ open, current, onClose }: { open: boolean; current: number; onClose: () => void }) {
  const first = useRef<HTMLAnchorElement>(null);
  const { conta } = useConta();

  /* trava a rolagem da página e leva o foco para o primeiro link */
  useEffect(() => {
    if (!open) return;
    const y = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    first.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => { document.body.style.overflow = y; document.removeEventListener("keydown", key); };
  }, [open, onClose]);

  /* ao voltar para a tela larga, o menu de celular não faz sentido */
  useEffect(() => {
    const m = matchMedia("(min-width: 981px)");
    const f = () => { if (m.matches) onClose(); };
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [onClose]);

  const go = (e: React.MouseEvent, s: Sec) => {
    e.preventDefault();
    onClose();
    history.replaceState(null, "", s.href === "#inicio" ? location.pathname + location.search : s.href);
    const behavior = reduceMotion ? "auto" : "smooth";
    document.body.style.overflow = "";   // destrava a rolagem já, sem esperar o efeito de fechar
    if (s.href === "#inicio") scrollTo({ top: 0, behavior });
    else document.querySelector(s.href)?.scrollIntoView({ behavior, block: "start" });
  };

  return (
    <div className={`mnav${open ? " open" : ""}`} id="mnav" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden={!open} inert={!open}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <nav className="mnav-list" aria-label="Seções">
        {LINKS.map((s, i) => (
          <a key={s.href} href={s.href} ref={i === 0 ? first : undefined} style={vars({ "--i": i })}
            aria-current={i === current ? "true" : undefined} onClick={(e) => go(e, s)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: s.icon }} />
            {s.label}
          </a>
        ))}
      </nav>
      <div className="mnav-cta" style={vars({ "--i": LINKS.length })} onClick={() => { document.body.style.overflow = ""; onClose(); }}>
        {conta ? (
          <>
            {/* já entrou no app: a conta aparece aqui e o botão leva direto para dentro dela */}
            <p className="mnav-conta"><FotoDaConta conta={conta} />Na sua conta, <b>{rotuloDa(conta)}</b></p>
            <Btn href={APP}>Abrir o app</Btn>
            <button type="button" className="btn btn-ghost" onClick={() => sair()}>Sair da conta</button>
          </>
        ) : (
          <>
            <Btn href={APP_CRIAR}>Criar conta</Btn>
            <Btn href={APP_ENTRAR} kind="ghost">Já tenho conta: entrar</Btn>
          </>
        )}
      </div>
    </div>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [escondida, setEscondida] = useState(false);   // descendo a página, a barra sobe e some; subindo um pouco, ela volta
  const [closing, setClosing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [current, setCurrent] = useState(0);   // índice da seção que está na tela
  const currentRef = useRef(0);
  const closeTimer = useRef(0);
  const closeMenu = useRef(() => setMenuOpen(false)).current;
  const { conta, token } = useConta();   // quem já entrou (no app ou no site) aparece aqui com a própria conta (lib/conta.ts)
  const { props: linksProps, lente, entrar: lenteEntra } = useLente(current);

  /* qual seção está na tela: as posições das seções ficam guardadas e só são medidas de novo quando a página muda
     de tamanho; ao rolar, basta comparar com o scrollY (sem medir nada) */
  useEffect(() => {
    let ticking = false, tops: number[] = [], ultimoY = scrollY;
    const measure = () => {
      tops = SECTIONS.map((s) => {
        const el = document.querySelector(s.href);
        return el ? el.getBoundingClientRect().top + scrollY : Infinity;
      });
      spy();
    };
    const spy = () => {
      ticking = false;
      setScrolled(scrollY > 20);
      /* a barra some ao descer e volta ao subir (pedido do dono, 2026-11-19); perto do topo ela fica sempre. Um pouco de folga
         (6 px) para o tremor do dedo não fazer ela piscar */
      const dy = scrollY - ultimoY;
      if (scrollY < 80) setEscondida(false);
      else if (dy > 6) setEscondida(true);
      else if (dy < -6) setEscondida(false);
      if (Math.abs(dy) > 6 || scrollY < 80) ultimoY = scrollY;
      const y = scrollY + innerHeight * 0.35;
      let idx = 0;
      tops.forEach((t, i) => { if (t <= y) idx = i; });
      if (idx !== currentRef.current) { currentRef.current = idx; setCurrent(idx); }
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } };
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", measure);
    measure();
    return () => { ro.disconnect(); removeEventListener("scroll", onScroll); removeEventListener("resize", measure); };
  }, []);

  const closeMega = () => {
    setClosing(true);
    clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setClosing(false), 700);
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closeMega();
      (document.activeElement as HTMLElement | null)?.blur?.();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);

  /* clique em um link do menu de cima: vai ao momento certo e fecha o painel */
  const onNavClick = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    if (!a) return;
    if (a.dataset.moment) { e.preventDefault(); goMoment(a.dataset.moment); }
    if (a.closest(".mega")) closeMega();
    if (menuOpen) closeMenu();
  };

  return (
    <>
      <header className={`nav${scrolled ? " scrolled" : ""}${escondida && !menuOpen ? " escondida" : ""}${closing ? " closing" : ""}${menuOpen ? " menu-open" : ""}`} id="nav" onClick={onNavClick}>
        <div className="nav-in">
          <a href="#" className="logo logo-nome" aria-label="RONDO"><Nome /></a>
          <nav className="nav-links" aria-label="Principal" {...linksProps}>
            <span className="nav-lente" ref={lente} aria-hidden="true" />
            {MENU.map((m) => (
              <div className="nav-item" key={m.key}
                onPointerEnter={(e) => { posicionar(e.currentTarget); lenteEntra(e.currentTarget); }}
                onFocusCapture={(e) => { posicionar(e.currentTarget); lenteEntra(e.currentTarget); }}>
                <a className="nav-trigger" href={m.href}>{m.trigger}</a>
                <div className="mega" role="region" aria-label={m.label}>
                  <div className="mega-card">
                    {m.cols.map((c) => (
                      <div className="mega-col" key={c.t}>
                        <h5>{c.t}</h5><p>{c.d}</p>
                        {c.items.map((i) => (
                          <a className="mi" key={i.t} href={i.href} data-moment={i.moment}><b>{i.t}</b><span>{i.d}</span></a>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </nav>
          <div className="nav-end">
            <TendaBotao comNome />
            {/* com o token e a conta ainda sendo conferida, o lugar fica vazio por um instante (sem piscar "Entrar") */}
            {conta ? <ContaMenu /> : token ? null : <><Btn href={APP_ENTRAR} kind="ghost" small>Entrar</Btn><Btn href={APP_CRIAR} small>Criar conta</Btn></>}
          </div>
          {/* no celular a tenda fica ao lado dos três riscos, sempre à vista */}
          <TendaBotao className="tenda-btn-celular" />
          <button className="burger" type="button" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="mnav"
            onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}>
            <span aria-hidden="true"><i /><i /><i /></span>
          </button>
        </div>
      </header>
      <MobileMenu open={menuOpen} current={current} onClose={closeMenu} />
    </>
  );
}
