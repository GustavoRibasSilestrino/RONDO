import type { CSSProperties } from "react";

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mq = (q: string) => typeof matchMedia !== "undefined" && matchMedia(q).matches;
/* o site não tem movimento de entrada nem efeitos nos botões (desde 2026-12-21, pedido do dono: "tire o glitch de tudo"):
   funciona sempre como para quem pediu menos movimento no sistema. O CSS que acompanha está em styles/parado.css.
   (O RONDIN continua se mexendo: components/RondinBola.tsx olha o pedido do sistema por conta própria.) */
export const reduceMotion = true;
export const finePointer = mq("(hover: hover) and (pointer: fine)");
/* variáveis CSS inline (--x) sem brigar com o tipo CSSProperties */
export const vars = (o: Record<string, string | number>) => o as CSSProperties;
