import { useEffect, useRef } from "react";
import { ligarCena } from "../lib/heroCena";
import { APP_CRIAR } from "../lib/rotas";
import { Btn } from "./ui";

/* Topo: tela cheia, com o rapaz de óculos verdes. Desde 2026-12-22 (pedido do dono) a foto é viva:
   o cursor (ou o dedo) é um pincel, e por onde passa aparece a mesma cena no claro, que depois seca e some (lib/heroCena.ts).
   Desde 2026-12-23 a cabeça é 3D e segue o ponteiro (lib/heroCabeca.ts).
   O canvas é só enfeite: sem ele fica a imagem parada do CSS (cenas.css). O texto não tem animação de entrada (parado.css). */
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
