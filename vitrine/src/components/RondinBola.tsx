import { useEffect, useId, useRef, useState } from "react";
import { criarVida, POSE_PARADA, RAIO_BOLA, type Pose } from "../lib/rondinVida";

/* O RONDIN no site (desde 2026-12-21, pedido do dono, no lugar do vídeo 3D da esfera de pontos): a bolinha verde-escura com
   dois olhinhos, a mesma do app (app/src/componentes/BolaRondin.tsx). Flutua, olha em volta, pisca e solta faíscas
   (lib/rondinVida.ts). Usado no recado, nas pastas do treino e no RONDIN flutuante. Com `tocando` falso, ou para quem pediu
   menos movimento no sistema, fica parado, olhando para a frente. Fora da tela, o laço para. */
const VERDE = { claro: "#2f9a5c", meio: "#17703f", escuro: "#0b3f22", olho: "#03120a", luz: "#22c55e" };

export function RondinBola({ tamanho, tocando = true, className }: { tamanho: number; tocando?: boolean; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const vida = useRef(criarVida(Math.floor(Math.random() * 1e6) + 1)).current;
  const [pose, setPose] = useState<Pose>(POSE_PARADA);

  useEffect(() => {
    const menos = matchMedia("(prefers-reduced-motion: reduce)");
    if (!tocando || menos.matches) { setPose(POSE_PARADA); return; }
    let quadro = 0, anterior = 0, visivel = true;
    const io = "IntersectionObserver" in window && ref.current
      ? new IntersectionObserver(([e]) => { visivel = e.isIntersecting; })
      : null;
    if (io && ref.current) io.observe(ref.current);
    const laco = (agora: number) => {
      const dt = anterior ? Math.min(0.1, (agora - anterior) / 1000) : 0;
      anterior = agora;
      if (visivel) setPose(vida.passo(dt, { estado: "quieto", nivel: 0 }));
      quadro = requestAnimationFrame(laco);
    };
    quadro = requestAnimationFrame(laco);
    return () => { cancelAnimationFrame(quadro); io?.disconnect(); };
  }, [tocando, vida]);

  const R = RAIO_BOLA;
  return (
    <svg
      ref={ref} className={`rondin-bola${className ? ` ${className}` : ""}`} width={tamanho} height={tamanho} viewBox="0 0 100 100"
      style={{ width: tamanho, height: tamanho }} aria-hidden="true" focusable="false"
    >
      <defs>
        <radialGradient id={`corpo${id}`} cx="38%" cy="32%" r="72%">
          <stop offset="0" stopColor={VERDE.claro} />
          <stop offset="0.55" stopColor={VERDE.meio} />
          <stop offset="1" stopColor={VERDE.escuro} />
        </radialGradient>
        <radialGradient id={`faisca${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="0.32" stopColor="#d4fae1" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#4ade80" stopOpacity="0.35" />
          <stop offset="1" stopColor="#22c55e" stopOpacity="0" />
        </radialGradient>
      </defs>
      {pose.faiscas.map((f, i) => <circle key={i} cx={f.x} cy={f.y} r={f.r * 2.6} fill={`url(#faisca${id})`} opacity={f.a} />)}
      <g transform={`translate(50 ${50 + pose.y}) scale(${pose.sx} ${pose.sy})`}>
        <circle r={R} fill={`url(#corpo${id})`} />
        <ellipse cx={-R * 0.32} cy={-R * 0.42} rx={R * 0.3} ry={R * 0.17} fill="#ffffff" opacity={0.07} transform={`rotate(-24 ${-R * 0.32} ${-R * 0.42})`} />
        {[-1, 1].map((lado) => {
          const aperto = 1 - 0.28 * Math.abs(pose.olhoX);
          const ex = pose.olhoX * R * 0.4 + lado * 6.4 * aperto, ey = -R * 0.1 + pose.olhoY * R * 0.3;
          const w = 5.4 * aperto, h = Math.max(1.1, 14 * pose.abertura);
          return <rect key={lado} x={-w / 2} y={-h / 2} width={w} height={h} rx={w / 2} fill={VERDE.olho} transform={`translate(${ex} ${ey}) rotate(14)`} />;
        })}
      </g>
    </svg>
  );
}
