/* A curtida (2026-12-26, pedido do dono: "somente por um confetinho saindo assim, como se fosse o like"): ao curtir, uns papeizinhos
   saem do lança-confete, abrem, caem um pouco e SOMEM (0,8 s, uma vez só): nada fica parado em volta do ícone. Quem pede menos movimento no aparelho não vê. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useMovimentoDoAparelho } from '../lib/movimento';
import { cores } from '../tema';

/* cada papel: o ângulo de saída (graus, 0 = direita, 90 = cima), a distância, o tamanho, a cor e quantas voltas dá */
const PAPEIS: [number, number, number, number, number, number][] = [
  [150, 26, 4, 7, 0, 1.2], [128, 38, 5, 5, 1, -0.8], [112, 48, 3, 8, 2, 1.5], [96, 40, 5, 4, 3, -1.1], [84, 54, 4, 7, 0, 0.9],
  [70, 42, 3, 6, 1, -1.4], [56, 52, 5, 5, 2, 1], [42, 40, 4, 7, 3, -0.7], [28, 46, 3, 7, 0, 1.3], [12, 32, 5, 4, 1, -1],
];
const PASSOS = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
const GRAVIDADE = 34;

export function Confete({ disparo }: { disparo: number }) {
  const parado = useMovimentoDoAparelho();
  const v = useRef(new Animated.Value(0)).current;
  const [solto, setSolto] = useState(false);
  useEffect(() => {
    if (disparo === 0 || parado) return undefined;
    setSolto(true);
    v.setValue(0);
    const anim = Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    anim.start(({ finished }) => { if (finished) setSolto(false); });
    /* o relógio garante que eles saem da tela mesmo que o aparelho engasgue e a animação não chegue ao fim; interrompida no meio
       (a publicação saiu da tela, outro toque), somem junto. Papel parado no ar parece travado */
    const limite = setTimeout(() => setSolto(false), 1000);
    return () => { clearTimeout(limite); anim.stop(); setSolto(false); };
  }, [disparo, parado, v]);

  if (!solto) return null;
  const pintura = ['#22c55e', '#86efac', cores.texto, '#c9ef7a'];
  return (
    <View pointerEvents="none" style={st.origem} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {PAPEIS.map(([angulo, dist, w, h, cor, voltas], i) => {
        const rad = (angulo * Math.PI) / 180;
        /* sai rápido e freia (1 - (1 - t)³); a queda cresce com o quadrado do tempo */
        const saida = PASSOS.map((t) => 1 - (1 - t) ** 3);
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', width: w, height: h, borderRadius: w === h ? w / 2 : 1.5, backgroundColor: pintura[cor],
              opacity: v.interpolate({ inputRange: [0, 0.08, 0.62, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: PASSOS, outputRange: saida.map((s) => Math.cos(rad) * dist * s) }) },
                { translateY: v.interpolate({ inputRange: PASSOS, outputRange: saida.map((s, k) => -Math.sin(rad) * dist * s + GRAVIDADE * PASSOS[k] ** 2) }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${voltas * 360}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

/* a boca do lança-confete: um pouco acima e à direita do meio do ícone */
const st = StyleSheet.create({ origem: { position: 'absolute', left: '50%', top: '38%', width: 0, height: 0, zIndex: 5 } });
