/* As peças de desenho das telas do mascote (o provador, a criação e a foto), a partir da referência do dono (2026-12-22): preto
   e grafite, cantos retos, botões quadrados com contorno fino e uma luz suave atrás do mascote. Sempre escuras, nos dois temas,
   como as telas do RONDIN. O destaque é o verde do app. */
import React from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, Text as TextoSvg } from 'react-native-svg';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { escuro, FONTE, VERDE } from '../../tema';

export const PALCO = { fundo: '#121212', cartao: '#262626', cartao2: '#343434', sobre: '#404040', linha: 'rgba(255,255,255,0.24)', barra: '#000000' } as const;

type Estado = { pressed: boolean; hovered?: boolean; focused?: boolean };
/* o anel do foco só no teclado (no navegador); no toque não aparece */
export const foco = (e: Estado) => (Platform.OS === 'web' && e.focused ? ({ outlineStyle: 'solid', outlineWidth: 2, outlineColor: '#86efac', outlineOffset: 2 } as object) : null);

/* o fundo: grafite com a luz atrás do mascote */
export function FundoPalco() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: PALCO.fundo }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="palcoLuz" cx="50%" cy="42%" rx="62%" ry="46%">
            <Stop offset="0" stopColor="#3b4a45" stopOpacity={0.95} />
            <Stop offset="0.55" stopColor="#242b29" stopOpacity={0.7} />
            <Stop offset="1" stopColor={PALCO.fundo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#palcoLuz)" />
      </Svg>
    </View>
  );
}

/* o botão quadrado do alto (voltar, criar, buscar, mais) */
export function BotaoQuadrado({ icone, rotulo, aoPressionar, cheio, marcado }: { icone: NomeIcone; rotulo: string; aoPressionar: () => void; cheio?: boolean; marcado?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={marcado === undefined ? undefined : { selected: marcado }} onPress={aoPressionar} hitSlop={4}
      style={(e: Estado) => [st.quadrado, cheio && st.quadradoCheio, (e.hovered || e.pressed) && { backgroundColor: cheio ? (e.pressed ? VERDE.toque : VERDE.sobre) : PALCO.cartao2 }, foco(e)]}
    >
      <Icone nome={icone} tamanho={21} cor="#ffffff" />
    </Pressable>
  );
}

/* o botão de largura inteira: cheio (verde), neutro (grafite) ou só o contorno */
export function BotaoReto({ titulo, aoPressionar, tipo = 'neutro', icone, desabilitado, style }: {
  titulo: string; aoPressionar: () => void; tipo?: 'cheio' | 'neutro' | 'contorno'; icone?: NomeIcone; desabilitado?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const base = tipo === 'cheio' ? VERDE.botao : tipo === 'neutro' ? PALCO.cartao2 : PALCO.fundo;
  const sobre = tipo === 'cheio' ? VERDE.sobre : tipo === 'neutro' ? PALCO.sobre : PALCO.cartao;
  const toque = tipo === 'cheio' ? VERDE.toque : PALCO.cartao;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ disabled: !!desabilitado }} disabled={desabilitado} onPress={aoPressionar}
      style={(e: Estado) => [st.reto, { backgroundColor: e.pressed ? toque : e.hovered ? sobre : base }, tipo === 'contorno' && { borderWidth: 1, borderColor: '#ffffff' }, desabilitado && { opacity: 0.45 }, foco(e), style]}
    >
      {icone ? <Icone nome={icone} tamanho={18} cor="#ffffff" /> : null}
      <T tam={15} peso="500" cor="#ffffff" linhas={1}>{titulo}</T>
    </Pressable>
  );
}

/* o nome do outfit em degradê, embaixo do título, como na referência */
export function NomeDegrade({ texto, claro }: { texto: string; claro?: boolean }) {
  return (
    <View accessible accessibilityLabel={`Outfit: ${texto}`} style={{ height: 22, alignSelf: 'stretch', alignItems: 'center' }}>
      <Svg width={220} height={22}>
        <Defs>
          <LinearGradient id={claro ? 'nomeLookClaro' : 'nomeLook'} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={claro ? '#15803d' : '#4ade80'} />
            <Stop offset="1" stopColor={claro ? '#0369a1' : '#7dd3fc'} />
          </LinearGradient>
        </Defs>
        <TextoSvg x={110} y={16} textAnchor="middle" fontSize={14.5} fontFamily={FONTE['500']} fill={claro ? 'url(#nomeLookClaro)' : 'url(#nomeLook)'}>{texto}</TextoSvg>
      </Svg>
    </View>
  );
}

const st = StyleSheet.create({
  quadrado: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: PALCO.linha, backgroundColor: 'rgba(18,18,18,0.72)' },
  quadradoCheio: { backgroundColor: VERDE.botao, borderColor: VERDE.botao },
  reto: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
});
export const CORES = escuro;
