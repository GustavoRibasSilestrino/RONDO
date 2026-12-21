import { useLayoutEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "../lib/gsap";
import { primeiraTela } from "../lib/navegar";
import { APP_CRIAR } from "../lib/rotas";
import { reduceMotion } from "../lib/util";
import { Btn } from "./ui";

/* Topo: tela cheia com a foto do mascote correndo na pista entre as montanhas (imagem do dono, desde 2026-12-18) e o título
   à esquerda. Logo abaixo da primeira tela vem a passagem de nuvens (as nuvens do dono, em assets/cenas): parada, ela fica
   fora da tela e nada aparece; ao rolar, nuvens grandes e espalhadas sobem mais rápido que a página, cobrem a foto e trazem
   atrás delas a faixa que escurece até o preto, emendada na seção seguinte (pedido do dono, 2026-12-18: "que apareça só
   enquanto eu rolar, e que as nuvens venham puxando a segunda tela"). O nome RONDO grande no céu saiu no mesmo dia. */
import nuvem1 from "../assets/cenas/nuvem-1.webp";
import nuvem2 from "../assets/cenas/nuvem-2.webp";
import nuvem3 from "../assets/cenas/nuvem-3.webp";
import nuvem4 from "../assets/cenas/nuvem-4.webp";
import nuvem5 from "../assets/cenas/nuvem-5.webp";

/* as nuvens soltas: a imagem, a classe (posição e tamanho no CSS) e a velocidade (quanto ela sobe por pixel rolado) */
const NUVENS: [string, string, number][] = [
  [nuvem2, "n-a", 0.85], [nuvem1, "n-b", 0.62], [nuvem5, "n-c", 0.74], [nuvem3, "n-d", 0.5],
  [nuvem4, "n-e", 0.4], [nuvem3, "n-f", 0.68], [nuvem5, "n-g", 0.32],
];
export function Hero() {
  const raiz = useRef<HTMLElement>(null);
  /* GSAP: a entrada em sequência (título, frase, botões). Só na primeira vez: depois de uma troca de tela, já está tudo no lugar */
  useLayoutEffect(() => {
    if (!raiz.current) return;
    /* as nuvens andam com a rolagem (não são entrada): ficam mesmo com o site parado (styles/parado.css) */
    const nuvens = raiz.current.nextElementSibling;
    /* A passagem fica por cima do pé da foto. Parada, tudo nela está empurrado para baixo da borda da foto, sobre o
       começo da segunda tela, fora da tela (nada aparece). Ao rolar: as faixas sobem até o lugar delas e o preto encosta no começo da segunda tela (as nuvens puxam
       a segunda tela); as nuvens soltas sobem mais rápido, cada uma na sua velocidade, por cima da foto. */
    const ctxNuvens = gsap.context(() => {
      if (!nuvens) return;
      const alt = () => (nuvens as HTMLElement).offsetHeight;
      const tela = () => window.innerHeight;
      const rolagem = (fim: () => number) =>
        ({ trigger: raiz.current, start: "top top", end: () => `+=${fim()}`, scrub: 0.4, invalidateOnRefresh: true });
      nuvens.querySelectorAll<HTMLElement>("[data-vel]").forEach((el) => {
        const vel = Number(el.dataset.vel);
        if (el.dataset.faixa != null) {
          /* a faixa nasce com o topo na borda de baixo da foto e sobe mais rápido que a página (1,8 px por px rolado):
             as nuvens dela passam logo para cima da foto, sem deixar aparecer o preto da segunda tela entre elas */
          gsap.fromTo(el, { y: () => alt() }, { y: () => -alt() * vel, ease: "none", scrollTrigger: rolagem(() => alt() * (1 + vel) / 1.8) });
        } else {
          /* as soltas andam grudadas na muralha, formando a crista dela (pedido do dono, 2026-12-18: nuvens densas, sem
             vão para ver o fundo): as da frente no mesmo ritmo, as de trás um pouco à frente, crescendo por trás da crista */
          const ritmo = 1.8 + (el.dataset.frente != null ? 0 : vel * 0.5);
          const fim = () => alt() * (ritmo / 1.8 - 1);
          /* começam 6% mais baixo: as que nascem acima do topo da passagem (top negativo) não espiam no pé da primeira tela */
          gsap.fromTo(el, { y: () => alt() * 1.06 }, { y: () => -fim(), ease: "none", scrollTrigger: rolagem(() => (alt() + fim()) / ritmo) });
        }
      });
    }, nuvens ?? undefined);
    if (reduceMotion || !primeiraTela()) { ScrollTrigger.refresh(); return () => ctxNuvens.revert(); }
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".hero-title .ln", { yPercent: 40, opacity: 0, duration: 1, stagger: 0.14, clearProps: "transform,opacity" }, 0.15)
        .from(".hero-texto .lead", { y: 24, opacity: 0, duration: 0.9, clearProps: "transform,opacity" }, 0.55)
        /* os botões já nascem no lugar certo, os dois juntos: só clareiam (antes subiam 20 px um depois do outro, e o
           "Ver o app" aparecia mais baixo que o vizinho até chegar) */
        .from(".hero-cta .btn", { opacity: 0, duration: 0.6, clearProps: "opacity" }, 0.7);
    }, raiz);
    ScrollTrigger.refresh();
    return () => { ctx.revert(); ctxNuvens.revert(); };
  }, []);
  return (
    <>
    <section className="hero" id="inicio" ref={raiz}>
      <div className="hero-grao" aria-hidden="true" />

      <div className="wrap hero-in hero-grade">
        <div className="hero-texto">
          <h1 className="hero-title" aria-label="Vença o você de ontem.">
            <span className="ln">Vença o você</span>
            <span className="ln trail">de ontem.</span>
          </h1>
          <p className="lead">Treino, dieta, constância e comunidade em um só app, e recados de voz para o seu eu do futuro.</p>
          <div className="hero-cta">
            <Btn href={APP_CRIAR}>Criar conta grátis <span className="arrow">→</span></Btn>
            <Btn href="#recursos" kind="ghost">Ver o app</Btn>
          </div>
        </div>
      </div>

    </section>
    {/* a passagem para a seção de baixo: nuvens soltas e duas faixas que terminam no preto */}
    <div className="hero-nuvens" aria-hidden="true">
      <span className="hero-nuvens-tras" data-faixa="" data-vel="0.3" />
      {NUVENS.slice(3).map(([src, cls, vel]) => <img key={cls} className={`nuvem ${cls}`} src={src} alt="" data-vel={vel} decoding="async" />)}
      <span className="hero-nuvens-frente" data-faixa="" data-vel="0" />
      {NUVENS.slice(0, 3).map(([src, cls, vel]) => <img key={cls} className={`nuvem ${cls}`} src={src} alt="" data-vel={vel} data-frente="" decoding="async" />)}
      {/* a sombra: anda com a faixa da frente e escurece só o pé da passagem, onde as nuvens encostam na segunda tela
          (as soltas ficam brancas no alto; pedido do dono, 2026-12-21) */}
      <span className="hero-nuvens-sombra" data-faixa="" data-vel="0" />
    </div>
    </>
  );
}
