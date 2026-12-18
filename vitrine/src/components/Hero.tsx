import { useLayoutEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "../lib/gsap";
import { primeiraTela } from "../lib/navegar";
import { APP_CRIAR } from "../lib/rotas";
import { reduceMotion } from "../lib/util";
import { Btn } from "./ui";

/* Topo: tela cheia com a foto do mascote correndo na pista entre as montanhas (imagem do dono, desde 2026-12-18), o nome
   RONDO no céu em Cinzel e o título à esquerda. No pé, uma faixa de nuvens douradas (as nuvens do dono, montadas em
   assets/cenas/nuvens-frente.webp e nuvens-tras.webp) que escurece até o preto e emenda na seção seguinte, de fundo preto.
   Ao rolar, as nuvens sobem mais rápido que a página e cobrem a foto. */
export function Hero() {
  const raiz = useRef<HTMLElement>(null);
  /* GSAP: a entrada em sequência (título, frase, botões). Só na primeira vez: de volta da loja, já está tudo no lugar */
  useLayoutEffect(() => {
    if (reduceMotion || !raiz.current) return;
    const nuvens = raiz.current.nextElementSibling;
    /* as nuvens sobem com a rolagem (a da frente mais que a de trás) */
    const ctxNuvens = gsap.context(() => {
      const rolagem = { trigger: raiz.current, start: "top top", end: "bottom top", scrub: true };
      gsap.to(".hero-nuvens-frente", { yPercent: -22, ease: "none", scrollTrigger: rolagem });
      gsap.to(".hero-nuvens-tras", { yPercent: -10, ease: "none", scrollTrigger: { ...rolagem } });
    }, nuvens ?? undefined);
    if (!primeiraTela()) return () => ctxNuvens.revert();
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        /* o nome nasce do céu: clareia e as letras se aproximam */
        .from(".hero-nome", { opacity: 0, letterSpacing: "0.34em", duration: 1.8, ease: "expo.out", clearProps: "opacity,letterSpacing" }, 0)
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
      <p className="hero-nome" aria-hidden="true">RONDO</p>

      <div className="wrap hero-in hero-grade">
        <div className="hero-texto">
          <h1 className="hero-title" aria-label="Vença o você de ontem.">
            <span className="ln titulo-pixel">Vença o você</span>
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
    {/* a passagem para a seção de baixo: duas faixas de nuvens que terminam no preto */}
    <div className="hero-nuvens" aria-hidden="true">
      <span className="hero-nuvens-tras" />
      <span className="hero-nuvens-frente" />
    </div>
    </>
  );
}
