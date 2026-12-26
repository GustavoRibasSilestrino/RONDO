/* O alto de cada aba, sem barra (2026-12-26, pedido do dono: "nas outras abas... tenha somente a fotinha de perfil no canto direito
   e as funções padrões de cada uma das telas"). Uma linha transparente que faz parte da tela e rola junto com ela: à esquerda, os
   botões redondos de vidro daquela aba (as configurações, a busca, o filtro); à direita, a sua foto, que leva ao Perfil.
   A barra com o nome RONDO existe só no Feed (CabecalhoApp.tsx).
   `sobreFoto`: a linha está em cima de uma foto (a capa do clube): vidro claro e ícones brancos nos dois temas. */
import React, { useRef } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useLoja } from '../estado/loja';
import type { Retangulo } from '../lib/botaoMais';
import { Avatar } from '../telas/comunidade/Avatar';
import { cores, estilos } from '../tema';
import { Icone, type NomeIcone } from './Icone';
import { IconeMenu } from './IconeMenu';
import { Vidro } from './Vidro';

type Toque = { pressed: boolean; hovered?: boolean };

export function TopoAba({ children, aoPerfil, sobreFoto, style }: { children?: React.ReactNode; aoPerfil?: () => void; sobreFoto?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.linha, style]}>
      <View style={st.funcoes}>{children}</View>
      {aoPerfil ? <FotoTopo aoPressionar={aoPerfil} sobreFoto={sobreFoto} /> : null}
    </View>
  );
}

/* a sua foto, com um anel fino em volta */
export function FotoTopo({ aoPressionar, sobreFoto }: { aoPressionar: () => void; sobreFoto?: boolean }) {
  const { estado } = useLoja();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Abrir o seu perfil" onPress={aoPressionar} hitSlop={4}
      style={({ pressed, hovered }: Toque) => [st.foto, sobreFoto && st.fotoSobreFoto, (pressed || hovered) && { opacity: 0.82 }]}>
      <Avatar nome={estado.usuario?.nome ?? 'Você'} voce tamanho={40} />
    </Pressable>
  );
}

/* um botão redondo do alto. `icone="menu"` desenha as três barras do app. `aoPressionar` recebe onde o botão está na janela, para
   um menu abrir colado nele. */
export function BotaoTopo({ icone, rotulo, ativo, sobreFoto, aoPressionar }: { icone: NomeIcone | 'menu'; rotulo: string; ativo?: boolean; sobreFoto?: boolean; aoPressionar: (onde: Retangulo) => void }) {
  const caixa = useRef<React.ElementRef<typeof View>>(null);
  const tocar = () => {
    if (!caixa.current) { aoPressionar({ x: 0, y: 0, w: 0, h: 0 }); return; }
    caixa.current.measureInWindow((x, y, w, h) => aoPressionar({ x, y, w, h }));
  };
  const cor = ativo ? (sobreFoto ? '#111111' : cores.fundo) : sobreFoto ? '#ffffff' : cores.texto;
  return (
    <View ref={caixa} collapsable={false}>
      <Vidro interativo style={[st.botao, sobreFoto && st.botaoSobreFoto, ativo && { backgroundColor: sobreFoto ? '#ffffff' : cores.texto }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={{ selected: !!ativo }} onPress={tocar} hitSlop={3}
          style={({ pressed, hovered }: Toque) => [st.toque, (pressed || hovered) && !ativo && { backgroundColor: sobreFoto ? 'rgba(255,255,255,0.16)' : cores.cartao2 }]}>
          {icone === 'menu' ? <IconeMenu tamanho={20} cor={cor} /> : <Icone nome={icone} tamanho={19} cor={cor} />}
        </Pressable>
      </Vidro>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 46 },
  funcoes: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  foto: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: cores.linha2 },
  fotoSobreFoto: { borderColor: 'rgba(255,255,255,0.75)' },
  botao: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: cores.linha2, backgroundColor: cores.cartao },
  botaoSobreFoto: { borderColor: 'rgba(255,255,255,0.24)', backgroundColor: 'rgba(0,0,0,0.28)', ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as object) : null) },
  toque: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
