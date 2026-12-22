import { useEffect, useRef } from "react";
import { ligarCena } from "../lib/heroCena";
import { APP_CRIAR } from "../lib/rotas";
import { Btn } from "./ui";

/* Topo: tela cheia, com o rapaz de óculos verdes. Desde 2026-12-22 (pedido do dono) a foto é viva: clarões de luz acendem atrás
   dele, e onde o cursor (ou o dedo) passa ele se desfaz em pontos verdes e depois volta, como o RONDIN (lib/heroCena.ts).
   O canvas é só enfeite: sem ele fica a foto parada do CSS (cenas.css). O texto não tem animação de entrada (parado.css). */
export function Hero() {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    return ligarCena(c, () => c.classList.add("is-on"));
  }, []);
  return (
    <section className="hero" id="inicio">
      <canvas className="hero-cena" ref={tela} aria-hidden="true" />
      <div className="hero-veu" aria-hidden="true" />

      <div className="wrap hero-in hero-grade">
        <div className="hero-texto">
          <h1 className="hero-title" aria-label="Vença o você de ontem.">
            <span className="ln">Vença o você</span>{" "}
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
  );
}
