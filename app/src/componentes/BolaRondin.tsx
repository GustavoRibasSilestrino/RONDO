/* O desenho do RONDIN (desde 2026-12-21, pedido do dono): uma bolinha verde-escura com dois olhinhos pretos em pílula, um
   pouco inclinados, inspirada numa animação que ele mandou. Só pinta uma pose (lib/rondinVida.ts diz como ela muda a cada
   quadro): a luz em volta, as faíscas, as ondas de toque, a bola e os olhos. Em SVG, igual no celular e no navegador. */
import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, RadialGradient, Rect, Stop } from 'react-native-svg';
import { RAIO_BOLA, type Pose } from '../lib/rondinVida';

/* o verde do RONDIN: escuro, com um brilho mais claro no alto à esquerda */
export const VERDE_RONDIN = { claro: '#2f9a5c', meio: '#17703f', escuro: '#0b3f22', olho: '#03120a', luz: '#22c55e' };

export function BolaRondin({ tamanho, pose, hud = false, semOlhos = false }: { tamanho: number; pose: Pose; hud?: boolean; semOlhos?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const R = RAIO_BOLA;
  const olhos = semOlhos ? null : [-1, 1].map((lado) => {
    const aperto = 1 - 0.28 * Math.abs(pose.olhoX);   // olhando de lado, os olhos ficam mais estreitos (a bola é redonda)
    const ex = pose.olhoX * R * 0.4 + lado * 6.4 * aperto;
    const ey = -R * 0.1 + pose.olhoY * R * 0.3;
    const w = 5.4 * aperto, h = Math.max(1.1, 14 * pose.abertura);
    return <Rect key={lado} x={-w / 2} y={-h / 2} width={w} height={h} rx={w / 2} fill={VERDE_RONDIN.olho} transform={`translate(${ex} ${ey}) rotate(14)`} />;
  });
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={`corpo${id}`} cx="38%" cy="32%" r="72%">
          <Stop offset="0" stopColor={VERDE_RONDIN.claro} />
          <Stop offset="0.55" stopColor={VERDE_RONDIN.meio} />
          <Stop offset="1" stopColor={VERDE_RONDIN.escuro} />
        </RadialGradient>
        <RadialGradient id={`halo${id}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0.45" stopColor="#15803d" stopOpacity={Math.min(0.55, pose.halo * 0.7)} />
          <Stop offset="0.75" stopColor="#14532d" stopOpacity={pose.halo * 0.22} />
          <Stop offset="1" stopColor="#052e16" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`faisca${id}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <Stop offset="0.32" stopColor="#d4fae1" stopOpacity="0.95" />
          <Stop offset="0.6" stopColor="#4ade80" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#22c55e" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {hud ? <Circle cx={50} cy={50} r={50} fill={`url(#halo${id})`} /> : null}
      {pose.aneis.map((a, i) => <Circle key={`a${i}`} cx={50} cy={50 + pose.y} r={a.r} fill="none" stroke={VERDE_RONDIN.luz} strokeOpacity={a.a} strokeWidth={0.8} />)}
      {pose.faiscas.map((f, i) => <Circle key={`f${i}`} cx={f.x} cy={f.y} r={f.r * 2.6} fill={`url(#faisca${id})`} opacity={f.a} />)}
      <G transform={`translate(50 ${50 + pose.y}) scale(${pose.sx} ${pose.sy})`}>
        <Circle cx={0} cy={0} r={R} fill={`url(#corpo${id})`} />
        <Ellipse cx={-R * 0.32} cy={-R * 0.42} rx={R * 0.3} ry={R * 0.17} fill="#ffffff" opacity={0.07} transform={`rotate(-24 ${-R * 0.32} ${-R * 0.42})`} />
        {olhos}
      </G>
    </Svg>
  );
}
