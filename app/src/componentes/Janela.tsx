/* A tela que abre POR CIMA da aba em que a pessoa está (desde 2026-12-26, pedido do dono: nada de pop-up no meio da tela). Ocupa a
   tela inteira com o vidro preto embaçado e a luz verde nas laterais (FundoVidro.tsx), sem trocar de aba: o X (ou o voltar do
   Android, ou o Esc no computador) devolve a pessoa ao mesmo lugar.
   Serve para tudo o que antes era uma janelinha: editar o perfil, montar e abrir um treino, criar clube e desafio, marcar alguém,
   o calendário, as confirmações.
   - no alto, o título no centro e o X à direita, parados; só o conteúdo rola;
   - `subtitulo`: uma frase curta embaixo do título;
   - `rodape`: a ação principal parada no pé, com respiro da margem (nada colado embaixo);
   - `centro`: para conteúdo curto (uma confirmação, um nome): fica no meio da altura, em vez de no alto;
   - `acao`: um botão de texto no canto direito no lugar do X, e o X passa para a esquerda (o Salvar do perfil).
   No navegador do celular, a tela se encolhe até a parte que o teclado deixa livre (lib/teclado.ts). */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { contarJanela } from '../lib/janelas';
import { useMovimentoReduzido } from '../lib/movimento';
import { useTecladoWeb } from '../lib/teclado';
import { cores, estilos } from '../tema';
import { FundoVidro } from './FundoVidro';
import { Icone, type NomeIcone } from './Icone';
import { T } from './Ui';

const nativo = Platform.OS !== 'web';

type Props = {
  aberta: boolean; aoFechar: () => void; titulo: string; children: React.ReactNode;
  subtitulo?: string; rodape?: React.ReactNode; centro?: boolean; acao?: { titulo: string; aoPressionar: () => void; desligada?: boolean };
};

export function Janela({ aberta, aoFechar, titulo, subtitulo, rodape, centro, acao, children }: Props) {
  const insets = useSafeAreaInsets();
  const vista = useTecladoWeb(aberta);
  const comTeclado = vista.base > 0;
  const reduzido = useMovimentoReduzido();
  const v = useRef(new Animated.Value(0)).current;
  const [visivel, setVisivel] = useState(aberta);
  useLayoutEffect(() => (aberta ? contarJanela() : undefined), [aberta]);
  useEffect(() => {
    if (aberta) setVisivel(true);
    if (reduzido) { v.setValue(aberta ? 1 : 0); if (!aberta) setVisivel(false); return undefined; }
    const anim = aberta
      ? Animated.timing(v, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: nativo })
      : Animated.timing(v, { toValue: 0, duration: 120, easing: Easing.in(Easing.quad), useNativeDriver: nativo });
    anim.start(({ finished }) => { if (finished && !aberta) setVisivel(false); });
    return () => anim.stop();
  }, [aberta, reduzido, v]);

  const fechar = <BotaoFechar aoPressionar={aoFechar} />;
  return (
    <Modal visible={visivel} transparent animationType="none" onRequestClose={aoFechar} statusBarTranslucent>
      <Animated.View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { opacity: v }]}>
        <FundoVidro />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[st.area, { paddingTop: insets.top }, comTeclado ? { top: vista.topo, bottom: vista.base } : null]}>
          <View style={[st.coluna, st.topo]}>
            <View style={st.lado}>{acao ? fechar : null}</View>
            <View accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>
              <T tam={17} peso="500" centro linhas={1} style={{ letterSpacing: -0.2 }}>{titulo}</T>
            </View>
            <View style={[st.lado, { alignItems: 'flex-end' }]}>
              {acao ? (
                <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!acao.desligada }} disabled={acao.desligada} onPress={acao.aoPressionar} hitSlop={4}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.acao, hovered && { backgroundColor: `rgba(${cores.tinta},0.06)` }, pressed && { opacity: 0.6 }, acao.desligada && { opacity: 0.4 }]}>
                  <T tam={16} peso="500">{acao.titulo}</T>
                </Pressable>
              ) : fechar}
            </View>
          </View>
          <ScrollView
            style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={[{ flexGrow: 1, paddingBottom: rodape ? 24 : Math.max(insets.bottom, 12) + 28 }, centro && { justifyContent: 'center', paddingBottom: 96 }]}
          >
            <View style={[st.coluna, { paddingTop: subtitulo ? 0 : 12 }]}>
              {subtitulo ? <T tam={14} cor={cores.texto2} centro linhas={3} style={st.subtitulo}>{subtitulo}</T> : null}
              {children}
            </View>
          </ScrollView>
          {rodape ? <View style={[st.coluna, st.rodape, { paddingBottom: comTeclado ? 12 : Math.max(insets.bottom, 12) + 14 }]}>{rodape}</View> : null}
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

/* o X num círculo de vidro */
export function BotaoFechar({ aoPressionar, rotulo = 'Fechar', icone = 'fechar' }: { aoPressionar: () => void; rotulo?: string; icone?: NomeIcone }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoPressionar} hitSlop={4}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fechar, (pressed || hovered) && { backgroundColor: `rgba(${cores.tinta},0.14)` }]}>
      <Icone nome={icone} tamanho={19} cor={cores.texto} />
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  area: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  coluna: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20 },
  topo: { flexDirection: 'row', alignItems: 'center', height: 64, gap: 8 },
  lado: { width: 72 },
  fechar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `rgba(${cores.tinta},0.07)` },
  acao: { minHeight: 44, paddingHorizontal: 12, marginRight: -12, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  subtitulo: { lineHeight: 21, maxWidth: 340, alignSelf: 'center', marginBottom: 26 },
  rodape: { paddingTop: 14 },
}));
