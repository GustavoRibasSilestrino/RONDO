/* O mascote do cartão do perfil: é uma foto, para o perfil abrir leve, mas tocado ele faz a pose do bíceps, sorri, olha para o
   músculo e volta (pedido do dono, 2026-12-23). É a mesma emoção do 3D (public/emocao.js), em quadros tirados dele: os braços
   sobem em cinco fotos, a pose fica, e o pulinho é do desenho inteiro. Para refazer os quadros: personagem-masculino-3d, na
   memória do projeto. Quem pediu menos movimento no aparelho vê só a troca para a pose. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, type ImageSourcePropType } from 'react-native';
import { FOTOS_MASCOTE } from '../../componentes/PalcoMascote';
import { useMovimentoDoAparelho } from '../../lib/movimento';
import { foco } from './base';

export const FOTO = { l: 620, a: 1200, topo: 58, pes: 1156, meio: 313.5 };   // a foto parada: o tamanho, onde começam a cabeça e o chão e o meio do corpo
const LARGA = { l: 760, meio: 383.5 };   // as da pose são mais largas, na mesma escala, para o braço caber

const QUADROS = {
  sobe1: require('../../../assets/mascote/pose/sobe-1.webp'), sobe2: require('../../../assets/mascote/pose/sobe-2.webp'), sobe3: require('../../../assets/mascote/pose/sobe-3.webp'),
  sobe4: require('../../../assets/mascote/pose/sobe-4.webp'), sobe5: require('../../../assets/mascote/pose/sobe-5.webp'),
  pose: FOTOS_MASCOTE.homem.biceps,
  olha1: require('../../../assets/mascote/pose/olha-1.webp'), olha2: require('../../../assets/mascote/pose/olha-2.webp'), olha3: require('../../../assets/mascote/pose/olha-3.webp'), olha4: require('../../../assets/mascote/pose/olha-4.webp'),
} as const satisfies Record<string, ImageSourcePropType>;
type Quadro = keyof typeof QUADROS | 'parado';

/* cada quadro e quanto ele fica (ms) */
const ROTEIRO: [Quadro, number][] = [
  ['parado', 90], ['sobe1', 34], ['sobe2', 34], ['sobe3', 34], ['sobe4', 42], ['sobe5', 60], ['pose', 280],
  ['olha1', 80], ['olha2', 220], ['olha3', 60], ['olha4', 120], ['olha3', 60], ['olha2', 170], ['olha3', 60], ['olha4', 120], ['olha3', 60], ['olha2', 280], ['olha1', 80],
  ['pose', 560], ['sobe5', 50], ['sobe4', 40], ['sobe3', 36], ['sobe2', 36], ['sobe1', 44],
];

export function MascoteVivo({ escala, rotulo, aoPressionar, style }: {
  escala: number;            // px na tela por px da foto
  rotulo?: string;           // o que o leitor de tela diz; sem ele, o toque é só um atalho
  aoPressionar?: () => void; // no lugar da pose (quem ainda não tem mascote vai criar um)
  style: { left: number; width: number; height: number };
}) {
  const calmo = useMovimentoDoAparelho();
  const [quadro, setQuadro] = useState<Quadro>('parado');
  const [focado, setFocado] = useState(false);   // só o foco do teclado: no toque, o contorno passaria por cima da pose
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulo = useRef(new Animated.Value(0)).current;
  const baixados = useRef(new Set<Quadro>(['parado'])).current;   // com a internet lenta, só os quadros que já chegaram: sem eles, ele sumiria
  useEffect(() => () => { if (relogio.current) clearTimeout(relogio.current); }, []);

  const tocar = () => {
    if (aoPressionar) { aoPressionar(); return; }
    if (relogio.current) return;   // já está fazendo
    const passos = (calmo ? ([['pose', 2200]] as [Quadro, number][]) : ROTEIRO).filter(([q]) => baixados.has(q));
    const passo = (i: number) => {
      setQuadro(passos[i]?.[0] ?? 'parado');
      relogio.current = i < passos.length ? setTimeout(() => passo(i + 1), passos[i][1]) : null;
    };
    passo(0);
    if (calmo) return;
    const ir = (toValue: number, duration: number, easing: (v: number) => number) => Animated.timing(pulo, { toValue, duration, easing, useNativeDriver: Platform.OS !== 'web' });
    pulo.setValue(0);
    Animated.sequence([ir(-0.25, 110, Easing.out(Easing.quad)), ir(1, 175, Easing.out(Easing.quad)), ir(-0.3, 190, Easing.in(Easing.quad)), ir(0, 170, Easing.out(Easing.quad))]).start();
  };

  const foto = (nome: Quadro, fonte: ImageSourcePropType, l: number, meio: number) => (
    <Image
      key={nome} source={fonte} resizeMode="contain" fadeDuration={0} accessibilityIgnoresInvertColors onLoad={() => { baixados.add(nome); }}
      style={{ position: 'absolute', top: -FOTO.topo * escala, left: style.width / 2 - meio * escala, width: l * escala, height: FOTO.a * escala, opacity: quadro === nome ? 1 : 0 }}
    />
  );
  /* abaixo de zero ele se encolhe, com os pés no lugar; acima, sai do chão */
  const alto = style.height;
  return (
    <Pressable
      {...(rotulo ? { accessibilityRole: 'button' as const, accessibilityLabel: rotulo } : { focusable: false, accessible: false, importantForAccessibility: 'no' as const })}
      onPress={tocar} style={[st.lugar, style, foco({ pressed: false, focused: focado })]}
      onFocus={(e) => { const alvo = e.target as unknown as { matches?: (s: string) => boolean } | null; setFocado(Platform.OS === 'web' && !!alvo?.matches?.(':focus-visible')); }}
      onBlur={() => setFocado(false)}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [
          { translateY: pulo.interpolate({ inputRange: [-1, 0, 1], outputRange: [alto * 0.05, 0, -alto * 0.036] }) },
          { scaleY: pulo.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.9, 1, 1.02] }) },
        ] }]}
      >
        {foto('parado', FOTOS_MASCOTE.homem.corpo, FOTO.l, FOTO.meio)}
        {aoPressionar ? null : (Object.keys(QUADROS) as (keyof typeof QUADROS)[]).map((n) => foto(n, QUADROS[n], LARGA.l, LARGA.meio))}
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({ lugar: { position: 'absolute', top: 0 } });
