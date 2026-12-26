/* Uma janelinha de vidro no MEIO da tela (pedido do dono, 2026-11-18: nada grudado na margem de baixo), para escolhas rápidas
   (marcar alguém, escolher um treino ou uma refeição na publicação). Título, um X para fechar e o conteúdo, que rola se for
   longo. Tocar fora ou no voltar do Android fecha. No computador, centralizada na coluna do conteúdo. Abre crescendo de leve
   (180 ms) e fecha mais rápido (120 ms); parada para quem pede menos movimento. Sobe junto com o teclado.
   Com `destaque` (desde 2026-12-04, pedido do dono: as janelas de criar clube e desafio "com um fundo mais bonito"): o fundo da
   janela fica num preto esverdeado, com um brilho verde suave no alto que se desfaz para baixo; o título vai
   maior, com uma frase embaixo, parado no alto enquanto o conteúdo rola. Nada de paisagem atrás dos campos (o dono pediu: atrapalhava ver os botões). O X fica sempre no
   canto, num círculo de vidro. */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useColuna } from '../lib/coluna';
import { useLayoutLargo } from '../lib/largura';
import { useMovimentoReduzido } from '../lib/movimento';
import { cores, estilos, VIDRO } from '../tema';
import { Icone } from './Icone';
import { T } from './Ui';

const nativo = Platform.OS !== 'web';

/* o fundo da janela em destaque: um preto com um fio de verde (no claro, o painel de sempre) */
const escuro = () => cores.tinta === '255,255,255';
const fundoDestaque = () => (escuro() ? 'rgba(7,14,9,0.95)' : cores.painel);

export function Janela({ aberta, aoFechar, titulo, destaque, subtitulo, children }: {
  aberta: boolean; aoFechar: () => void; titulo: string; children: React.ReactNode;
  destaque?: boolean; subtitulo?: string;
}) {
  const reduzido = useMovimentoReduzido();
  const { largo } = useLayoutLargo();
  const coluna = useColuna();
  const v = useRef(new Animated.Value(0)).current;
  const [visivel, setVisivel] = useState(aberta);
  useEffect(() => {
    if (aberta) setVisivel(true);
    if (reduzido) { v.setValue(aberta ? 1 : 0); if (!aberta) setVisivel(false); return; }
    const anim = aberta
      ? Animated.timing(v, { toValue: 1, duration: 180, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: nativo })
      : Animated.timing(v, { toValue: 0, duration: 120, easing: Easing.in(Easing.cubic), useNativeDriver: nativo });
    anim.start(({ finished }) => { if (finished && !aberta) setVisivel(false); });
    return () => anim.stop();
  }, [aberta, reduzido, v]);

  return (
    <Modal visible={visivel} transparent animationType="none" onRequestClose={aoFechar} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, st.veu, { opacity: v }]}>
        <Pressable accessibilityLabel="Fechar" onPress={aoFechar} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none"
        style={[st.centro, largo && coluna ? { left: coluna.x, width: coluna.w, right: undefined } : null]}>
        <Animated.View accessibilityViewIsModal style={[st.cartao, destaque ? { backgroundColor: fundoDestaque() } : null, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }] }]}>
          {destaque ? (
            <LinearGradient pointerEvents="none" colors={escuro() ? ['rgba(34,197,94,0.30)', 'rgba(22,163,74,0.10)', 'rgba(22,163,74,0)'] : ['rgba(22,163,74,0.16)', 'rgba(22,163,74,0)']}
              locations={escuro() ? [0, 0.45, 1] : [0, 1]} style={st.brilho} />
          ) : null}
          {destaque ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={aoFechar} hitSlop={4}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fechar, st.fecharVidro, (pressed || hovered) && { backgroundColor: 'rgba(0,0,0,0.6)' }]}>
              <Icone nome="fechar" tamanho={18} cor="#ffffff" />
            </Pressable>
          ) : null}
          {destaque ? null : <View style={st.topo}>
            <T tam={17} peso="500" style={{ flex: 1 }} linhas={1}>{titulo}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={aoFechar} hitSlop={4}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fechar, (pressed || hovered) && { backgroundColor: cores.cartao2 }]}>
              <Icone nome="fechar" tamanho={18} cor={cores.texto} />
            </Pressable>
          </View>}
          {/* o título em destaque fica parado no alto; só o conteúdo rola (o X nunca passa por cima dos campos) */}
          {destaque ? (
            <View style={st.cabeca}>
              <T tam={22} peso="500" linhas={1} style={{ letterSpacing: -0.4 }}>{titulo}</T>
              {subtitulo ? <T tam={13.5} peso="400" cor={cores.texto2} linhas={2} style={{ marginTop: 6 }}>{subtitulo}</T> : null}
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20 }}>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = estilos(() => StyleSheet.create({
  veu: { backgroundColor: 'rgba(0,0,0,0.5)' },
  centro: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', padding: 16 },
  cartao: {
    width: '100%', maxWidth: 440, maxHeight: '78%', borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: cores.linha2,
    backgroundColor: cores.tinta === '255,255,255' ? 'rgba(20,20,20,0.82)' : cores.painel, ...VIDRO,   // no claro, o vidro claro das folhas boxShadow: '0 30px 70px -24px rgba(0,0,0,0.95)',
  },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 8, height: 56 },
  fechar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  /* o X da janela em destaque: um círculo de vidro, sempre no canto, mesmo com o conteúdo rolando */
  fecharVidro: { position: 'absolute', top: 12, right: 12, zIndex: 2, backgroundColor: `rgba(${cores.tinta},0.08)`, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.14)`, ...VIDRO },
  brilho: { position: 'absolute', left: 0, right: 0, top: 0, height: 230 },
  cabeca: { paddingTop: 24, paddingLeft: 18, paddingRight: 66, paddingBottom: 16 },
}));
