/* O RONDIN na tela (o mesmo nome de antes, "Orbe", para todas as telas que o usam). Desde 2026-12-21 (pedido do dono) ele é
   uma bolinha verde-escura com dois olhinhos (componentes/BolaRondin.tsx), viva: flutua, olha em volta, pisca, solta faíscas,
   estica com a voz e achata quando é tocada (lib/rondinVida.ts). Antes era uma esfera de pontos (até 2026-12-21 havia um
   arquivo só para o navegador, Orbe.web.tsx, em canvas; agora é um desenho só, em SVG, no celular e no navegador).
   Com `hud`, ganha a luz verde em volta e, no navegador, os olhos seguem o cursor quando ele se mexe.
   Quem pede menos movimento vê a bolinha parada, olhando para a frente. */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { BolaRondin } from './BolaRondin';
import { amplitude, type EstadoOrbe } from '../lib/orbe';
import { useMovimentoDoAparelho } from '../lib/movimento';
import { criarVida, POSE_PARADA, type Pose } from '../lib/rondinVida';
import { nivelDaVoz } from '../lib/rondinVoz';

type Props = {
  tamanho: number; estado: EstadoOrbe;
  hud?: boolean;                 // a luz em volta (e, no navegador, os olhos seguem o cursor)
  pulso?: number;                // cada vez que este número muda, ele solta uma onda (ex.: a cada tecla digitada)
  aoPressionar?: () => void;     // tocar no RONDIN
  rotulo?: string;               // o que o toque faz, para leitores de tela
};

const NA_WEB = Platform.OS === 'web';
const PASSO_MINIMO = NA_WEB ? 0 : 1 / 30;   // no celular, até 30 quadros por segundo, para não pesar

export function Orbe({ tamanho, estado, hud, pulso, aoPressionar, rotulo }: Props) {
  const reduzido = useMovimentoDoAparelho();
  const vida = useRef(criarVida(Math.floor(Math.random() * 1e6) + 1)).current;
  const [pose, setPose] = useState<Pose>(POSE_PARADA);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const mira = useRef<{ x: number; y: number; ate: number } | null>(null);
  const no = useRef<{ getBoundingClientRect?: () => DOMRect } | null>(null);   // o elemento na página (navegador), para saber onde ele está

  /* uma onda pequena quando `pulso` muda (a primeira leitura não conta) */
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) { primeiro.current = false; return; }
    vida.tocar(false);
  }, [pulso, vida]);

  /* no navegador, com `hud`, os olhos seguem o cursor enquanto ele se mexe (parou por 2 s, ele volta a olhar em volta) */
  useEffect(() => {
    if (!NA_WEB || !hud || reduzido || typeof window === 'undefined') return undefined;
    const aoMover = (e: PointerEvent) => {
      const r = no.current?.getBoundingClientRect?.();
      if (!r) return;
      const px = e.clientX - (r.left + r.width / 2), py = e.clientY - (r.top + r.height / 2);
      mira.current = {
        x: Math.max(-1, Math.min(1, px / Math.max(220, window.innerWidth / 2.4))),
        y: Math.max(-1, Math.min(1, py / Math.max(220, window.innerHeight / 2.4))),
        ate: performance.now() + 2000,
      };
    };
    window.addEventListener('pointermove', aoMover, { passive: true });
    return () => window.removeEventListener('pointermove', aoMover);
  }, [hud, reduzido]);

  useEffect(() => {
    if (reduzido) { setPose(POSE_PARADA); return undefined; }
    let id = 0, anterior = 0, acumulado = 0;
    const t0 = Date.now();
    const laco = (agora: number) => {
      const dt = anterior ? Math.min(0.1, (agora - anterior) / 1000) : 0;
      anterior = agora;
      acumulado += dt;
      if (acumulado >= PASSO_MINIMO) {
        const e = estadoRef.current;
        const real = nivelDaVoz();
        const simulado = e === 'falando' ? Math.max(0, amplitude('falando', (Date.now() - t0) / 1000) - 0.4) * 1.6 : 0;
        const m = mira.current && mira.current.ate > agora ? mira.current : null;
        setPose(vida.passo(acumulado, { estado: e, nivel: real >= 0 ? real : simulado, mira: m }));
        acumulado = 0;
      }
      id = requestAnimationFrame(laco);
    };
    id = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(id);
  }, [reduzido, vida]);

  const desenho = <BolaRondin tamanho={tamanho} pose={pose} hud={hud} />;
  const medir = (el: unknown) => { no.current = el as typeof no.current; };
  const tocar = () => { if (!reduzido) vida.tocar(true); aoPressionar?.(); };
  if (!aoPressionar) return <Pressable ref={medir as never} disabled accessible={false} style={{ width: tamanho, height: tamanho }}>{desenho}</Pressable>;
  return (
    <Pressable
      ref={medir as never} accessibilityRole="button" accessibilityLabel={rotulo} onPress={tocar}
      style={({ pressed }) => ({ width: tamanho, height: tamanho, borderRadius: tamanho / 2, opacity: pressed ? 0.92 : 1 })}
    >
      {desenho}
    </Pressable>
  );
}
