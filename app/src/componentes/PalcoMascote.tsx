/* O palco: o mascote em 3D, com as roupas do outfit, enquadrado inteiro ou numa parte do corpo. Enquanto o 3D carrega fica a foto
   dele no mesmo lugar e tamanho, então nada pula quando ele aparece. `topo` e `base` são as faixas (px) cobertas pelo que a tela
   põe por cima: o mascote fica sempre no espaço livre entre elas. Tocado, ele faz a pose do bíceps e volta (public/emocao.js). */
import React, { useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ParteCorpo } from '../lib/roupas';
import type { Personagem } from '../tipos';
import { QuadroMascote, type AvisoMascote } from './QuadroMascote';
import { Botao, T } from './Ui';

export type Foco = 'corpo' | ParteCorpo;

/* as fotos do mascote com todas as peças, para os lugares sem 3D e para o tempo de carregar. `biceps` é a da pose, mais larga */
export const FOTOS_MASCOTE = {
  homem: { corpo: require('../../assets/mascote/homem-corpo.webp'), rosto: require('../../assets/mascote/homem-rosto.webp'), biceps: require('../../assets/mascote/homem-biceps.webp') },
} as const;

export function PalcoMascote({ corpo = 'homem', pecas, foco = 'corpo', topo = 0, base = 0, girar = 0, style }: {
  corpo?: Personagem['corpo']; pecas: string[]; foco?: Foco; topo?: number; base?: number;
  girar?: number;   // sobe a cada toque no botão de girar: um passo de giro por toque
  style?: StyleProp<ViewStyle>;
}) {
  const [situacao, setSituacao] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [vez, setVez] = useState(0);   // tentar de novo recarrega a página
  const inicio = useRef(`/personagem.html?corpo=homem&foco=${foco}&pecas=${pecas.join(',')}&topo=${Math.round(topo)}&base=${Math.round(base)}`).current;
  const giros = useRef(girar);
  const comando = useMemo(() => {
    const passo = girar - giros.current; giros.current = girar;
    return { pecas, foco, topo: Math.round(topo), base: Math.round(base), ...(passo ? { girar: passo * 0.7, vez: girar } : {}) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pecas.join(','), foco, topo, base, girar]);
  const aoAviso = (msg: AvisoMascote) => { if (msg.tipo === 'pronto' || msg.tipo === 'erro') setSituacao(msg.tipo); };

  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {situacao !== 'pronto' && foco === 'corpo' ? (
        <View pointerEvents="none" style={[st.foto, { top: topo, bottom: base }, situacao === 'erro' && { opacity: 0.25 }]}>
          <Image source={FOTOS_MASCOTE[corpo === 'homem' ? corpo : 'homem'].corpo} resizeMode="contain" style={st.imagem} accessibilityIgnoresInvertColors />
        </View>
      ) : null}
      {situacao !== 'erro' ? (
        <View style={[StyleSheet.absoluteFill, situacao === 'carregando' && { opacity: 0 }]}>
          <QuadroMascote key={vez} pagina={inicio} titulo="O seu personal em 3D" comando={comando} aoAviso={aoAviso} />
        </View>
      ) : (
        <View style={[st.erro, { top: topo, bottom: base }]}>
          <T tam={15} centro style={{ lineHeight: 22 }}>O personal em 3D não carregou. Confira a internet.</T>
          <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={() => { setSituacao('carregando'); setVez((n) => n + 1); }} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  foto: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  imagem: { width: '100%', height: '100%' },
  erro: { position: 'absolute', left: 24, right: 24, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
