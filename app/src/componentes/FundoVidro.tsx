/* O fundo das telas que abrem por cima do app (2026-12-26, pedido do dono, com referência): um vidro PRETO embaçado, que deixa só
   um vulto da tela de trás, e a luz verde da marca entrando pelas laterais. O meio fica escuro e livre, para o texto.
   A luz é uma imagem pequena e parada (assets/luzes/borda.webp, feita por scripts/gerar-luzes.py), esticada na tela: nada se mexe
   nem é recalculado ao rolar. No celular não há desfoque (pesa): o preto é mais fechado.
   No tema claro, o mesmo desenho em vidro branco.
   `luz`: desligada quando a tela tem a sua própria luz (RodaPessoas.tsx). */
import React from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { cores, estilos } from '../tema';

const BORDA = require('../../assets/luzes/borda.webp');
const web = Platform.OS === 'web';
export const temaEscuro = () => cores.tinta === '255,255,255';

export function FundoVidro({ luz = true }: { luz?: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.vidro]}>
      {luz ? <Image source={BORDA} resizeMode="stretch" accessibilityIgnoresInvertColors style={[st.luz, !temaEscuro() && { opacity: 0.38 }]} /> : null}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  vidro: {
    overflow: 'hidden',
    backgroundColor: temaEscuro() ? (web ? 'rgba(4,5,4,0.86)' : 'rgba(4,5,4,0.97)') : (web ? 'rgba(246,248,246,0.88)' : 'rgba(246,248,246,0.98)'),
    ...({ backdropFilter: 'blur(28px) saturate(120%)', WebkitBackdropFilter: 'blur(28px) saturate(120%)' } as object),
  },
  luz: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
}));
