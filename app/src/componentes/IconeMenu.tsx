/* O menu hambúrguer do app (desde 2026-12-26, com a imagem que o dono mandou): três traços finos de ponta redonda, o de cima curto e à
   esquerda, o do meio inteiro e o de baixo curto e à direita. Com o cursor em cima ou no toque (`ativo`), os dois curtos trocam de
   lado. As medidas são as da imagem: num ícone de 24, traço de 2,2, o inteiro com 18, os curtos com 10 e 8 de um traço ao outro. */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useMovimentoDoAparelho } from '../lib/movimento';
import { cores } from '../tema';

export function IconeMenu({ tamanho = 24, cor = cores.texto, ativo = false }: { tamanho?: number; cor?: string; ativo?: boolean }) {
  const parado = useMovimentoDoAparelho();
  const v = useRef(new Animated.Value(ativo ? 1 : 0)).current;
  useEffect(() => {
    if (parado) { v.setValue(0); return undefined; }
    const anim = Animated.timing(v, { toValue: ativo ? 1 : 0, duration: ativo ? 220 : 180, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [ativo, parado, v]);

  const u = tamanho / 24;
  const traco = 2.2 * u, inteiro = 18 * u, curto = 10 * u, anda = inteiro - curto;
  const barra = { height: traco, borderRadius: traco / 2, backgroundColor: cor };
  return (
    <View pointerEvents="none" style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: inteiro, gap: 5.8 * u }}>
        <Animated.View style={[barra, { width: curto, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, anda] }) }] }]} />
        <View style={barra} />
        <Animated.View style={[barra, { width: curto, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [anda, 0] }) }] }]} />
      </View>
    </View>
  );
}
