/* Rostinho redondo com a foto ou a inicial. A cor vem do nome, dentro da família do roxo; "você" é sempre o roxo da marca
   e mostra a sua foto de perfil, quando houver uma. A sua foto vem sempre da conta, e não da publicação ou da lista (que
   guardam a de quando foram baixadas): trocou, muda em todo lugar na hora, já enquanto a nova sobe (estado/edicaoPerfil.ts). */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { T } from '../../componentes/Ui';
import { useEdicaoPerfil } from '../../estado/edicaoPerfil';
import { useLoja } from '../../estado/loja';
import { useUriMidia } from '../../lib/midia';
import { cores, DEGRADE, FIM_DIAGONAL, INICIO_DIAGONAL } from '../../tema';

const TONS = ['#3c3c3c', '#494949', '#585858', '#515151', '#4b4b4b', '#434343'];

/* a foto, pelo id guardado no aparelho */
export function FotoRedonda({ id, tamanho }: { id: string; tamanho: number }) {
  const uri = useUriMidia(id, id.startsWith('http') ? id : undefined);   // foto de perfil guardada no servidor: o próprio endereço; senão, o arquivo do aparelho
  if (!uri) return null;
  return <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ position: 'absolute', width: tamanho, height: tamanho, borderRadius: tamanho / 2 }} resizeMode="cover" />;
}

export function Avatar({ nome, voce, tamanho = 38, foto, previa, semFoto }: { nome: string; voce?: boolean; tamanho?: number; foto?: string; previa?: string; semFoto?: boolean }) {
  const { estado } = useLoja();
  const { enviando } = useEdicaoPerfil();
  const minha = enviando ? enviando.foto ?? undefined : estado.usuario?.foto;
  const tom = TONS[[...nome].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TONS.length];
  const idFoto = semFoto ? undefined : previa ?? (voce ? minha : foto);   // previa e semFoto: a janela de edição, com a foto escolhida ou removida
  const inicial = (voce && nome === 'Você' ? estado.usuario?.nome ?? nome : nome).charAt(0).toUpperCase();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: voce ? cores.violeta : tom }}
    >
      {voce ? <LinearGradient pointerEvents="none" colors={DEGRADE.roxo} start={INICIO_DIAGONAL} end={FIM_DIAGONAL} style={StyleSheet.absoluteFill} /> : null}
      <T tam={Math.round(tamanho * 0.37)} peso="500" cor="#ffffff">{inicial}</T>
      {idFoto ? <FotoRedonda id={idFoto} tamanho={tamanho} /> : null}
    </View>
  );
}
