/* Capa de grupo: degradê de cima para baixo (as cores em lib/grupos.ts) com o ícone da categoria grande e apagado ao fundo.
   Serve de cartão, de cabeçalho e de prévia. Com `foto` (desde 2026-12-04, pedido do dono: foto de capa no clube e no desafio),
   a foto cobre a capa no lugar da cor e do ícone, com um escurecido embaixo para o texto branco ler bem. */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { categoria, CORES_GRUPO } from '../../lib/grupos';
import type { CategoriaGrupo } from '../../tipos';

/* `icone`: no lugar do ícone da categoria (os desafios usam o troféu); `raio`: o canto (as miniaturas são menores) */
export function Capa({ cor, cat, icone, foto, altura = 84, raio = 16, children }: { cor: number; cat?: CategoriaGrupo; icone?: NomeIcone; foto?: string | null; altura?: number; raio?: number; children?: React.ReactNode }) {
  const par = CORES_GRUPO[cor % CORES_GRUPO.length];
  return (
    <View style={{ height: altura, borderRadius: raio, overflow: 'hidden' }}>
      <LinearGradient colors={[par[0], par[1]]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      {foto ? (
        <>
          <Image source={{ uri: foto }} resizeMode="cover" accessibilityIgnoresInvertColors style={st.foto} />
          {/* só escurece onde há texto por cima (as miniaturas, sem texto, ficam com a foto limpa) */}
          {children ? <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.72)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} /> : null}
        </>
      ) : (
        <View pointerEvents="none" style={{ position: 'absolute', right: -altura * 0.12, top: -altura * 0.14, opacity: 0.2, transform: [{ rotate: '-12deg' }] }}>
          <Icone nome={icone ?? categoria(cat ?? 'outro').icone} tamanho={Math.round(altura * 1.5)} cor="#ffffff" espessura={1.1} />
        </View>
      )}
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  /* com largura e altura ditas: no navegador, só o "absoluteFill" deixaria a imagem no tamanho original dela */
  foto: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
});
