/* A foto da publicação no feed (pedido do dono, 2026-12-21, com referência): cantos bem redondos e um RECORTE no canto de baixo
   à direita, onde moram os botões de curtir e de compartilhar, "dentro" da foto. O recorte é desenhado (react-native-svg, com
   uma máscara de caminho), então funciona igual no celular e no navegador, sobre qualquer fundo.
   Publicação só de texto não passa por aqui (desde 2026-12-26 ela é só a escrita: CartaoPost.tsx). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Image as SvgImagem, Path, Rect } from 'react-native-svg';
import { Icone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { useUriMidia } from '../../lib/midia';
import type { Midia } from '../../tipos';

const R = 28;     // o canto de fora
const r = 16;     // os cantos do recorte
export const RECORTE = { largura: 124, altura: 50 };

/* o contorno: retângulo de cantos redondos com o degrau no canto de baixo à direita */
function contorno(W: number, H: number): string {
  const nw = RECORTE.largura, nh = RECORTE.altura;
  return [
    `M ${R} 0`, `H ${W - R}`, `A ${R} ${R} 0 0 1 ${W} ${R}`,
    `V ${H - nh - r}`, `A ${r} ${r} 0 0 1 ${W - r} ${H - nh}`,
    `H ${W - nw + r}`, `A ${r} ${r} 0 0 0 ${W - nw} ${H - nh + r}`,
    `V ${H - r}`, `A ${r} ${r} 0 0 1 ${W - nw - r} ${H}`,
    `H ${R}`, `A ${R} ${R} 0 0 1 0 ${H - R}`, `V ${R}`, `A ${R} ${R} 0 0 1 ${R} 0`, 'Z',
  ].join(' ');
}

type Props = {
  midia: Midia;                  // a primeira foto ou vídeo
  total?: number;                // quantas fotos e vídeos a publicação tem (mostra "1/3")
  aoAbrir?: () => void;
  acoes: React.ReactNode;        // os botões que ficam no recorte
};

export function FotoRecortada({ midia, total = 1, aoAbrir, acoes }: Props) {
  const [W, setW] = useState(0);
  const uri = useUriMidia(midia.id, midia.url);
  const prop = Math.min(1.5, Math.max(0.8, midia.largura / Math.max(1, midia.altura)));
  const H = W ? Math.round(W / prop) : 0;
  const id = `recorte-${midia.id}-${W}`;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ width: '100%', height: H || undefined, aspectRatio: H ? undefined : prop }}>
      {W ? (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={midia.tipo === 'video' ? 'Abrir vídeo' : 'Abrir foto'} disabled={!aoAbrir} onPress={aoAbrir} style={StyleSheet.absoluteFill}>
          <Svg width={W} height={H}>
            <Defs>
              <ClipPath id={id}><Path d={contorno(W, H)} /></ClipPath>
            </Defs>
            <Rect x={0} y={0} width={W} height={H} fill="#1a1a1a" clipPath={`url(#${id})`} />
            {midia.tipo === 'imagem' && uri ? (
              <SvgImagem href={{ uri }} x={0} y={0} width={W} height={H} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
            ) : null}
          </Svg>
          {midia.tipo === 'video' ? (
            <View pointerEvents="none" style={st.centro}><View style={st.play}><Icone nome="tocar" tamanho={22} cor="#ffffff" /></View></View>
          ) : null}
          {total > 1 ? <View pointerEvents="none" style={st.contador}><T tam={12} peso="500" cor="#ffffff">1/{total}</T></View> : null}
        </Pressable>
      ) : null}
      {/* os botões, no degrau */}
      <View style={st.recorte}>{acoes}</View>
    </View>
  );
}

const st = StyleSheet.create({
  recorte: { position: 'absolute', right: 0, bottom: 0, width: RECORTE.largura, height: RECORTE.altura, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingTop: 6, gap: 2 },
  centro: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  play: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  contador: { position: 'absolute', top: 14, right: 14, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
});
