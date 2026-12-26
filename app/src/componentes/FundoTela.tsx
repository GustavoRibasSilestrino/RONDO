/* O fundo das telas que abrem por cima do app (Janela.tsx, a roda de seguidores, o nível novo e o pagamento): PRETO SÓLIDO, sem luz
   verde, sem vidro e sem deixar ver a tela de trás (2026-12-26, pedido do dono: "tire o verde e deixe só uma tela preta sólida em
   todas elas"). No tema claro, em que as letras são escuras, o mesmo em branco. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { cores, estilos } from '../tema';

export const temaEscuro = () => cores.tinta === '255,255,255';

export function FundoTela() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.fundo]} />;
}

const st = estilos(() => StyleSheet.create({ fundo: { backgroundColor: temaEscuro() ? '#000000' : '#ffffff' } }));
