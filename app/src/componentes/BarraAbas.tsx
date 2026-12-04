/* Navegação do app: uma pílula de vidro flutuando no pé da tela, com todas as abas à vista (desde 2026-11-17).
   Desde 2026-12-04 (pedido do dono, a partir de vídeos do "Liquid Glass" do iPhone, o mesmo efeito da barra do site): todas as
   abas têm o ícone e o nome embaixo, do mesmo tamanho; a aba ativa fica com o ícone e o nome em verde, e uma LENTE de vidro
   escorrega até ela, esticando no caminho como líquido e assentando com um balanço. Ao apertar uma aba, a lente incha um pouco.
   Antes, a aba ativa era uma pílula verde mais larga com o nome ao lado. Para quem pede menos movimento, a lente só pula.
   Desde 2026-12-04 (pedido do dono): só o ícone, sem o nome embaixo (o nome continua para o leitor de tela). E dá para ARRASTAR
   o dedo pela barra: a lente segue o dedo, um pouco inflada, e a tela troca a cada aba que ela passa; ao soltar, ela assenta na
   aba mais perto. Um toque simples continua escolhendo a aba como antes. */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMovimentoReduzido } from '../lib/movimento';
import { cores, larguraMax, estilos, VERDE, VIDRO } from '../tema';
import { Icone, NomeIcone } from './Icone';
import { Vidro } from './Vidro';

export type ItemAba = { id: string; rotulo: string; icone: NomeIcone };

type Props = { itens: ItemAba[]; atual: string; aoEscolher: (id: string) => void };

const MARGEM = 12;     // da borda da tela até a barra
const RECHEIO = 6;     // da borda da barra até as abas
const ALTURA = 52;     // altura de cada aba (e da lente)

/* a cor da aba ativa: o verde claro no tema escuro, o verde do botão no claro */
const tintaAtiva = () => (cores.tinta === '255,255,255' ? '#4ade80' : VERDE.botao);

function Aba({ item, largura, ativo, aoPressionar, aoApertar, aoSoltar }: {
  item: ItemAba; largura: number; ativo: boolean; aoPressionar: () => void; aoApertar: () => void; aoSoltar: () => void;
}) {
  const cor = ativo ? tintaAtiva() : cores.texto;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: ativo }} accessibilityLabel={item.rotulo}
      onPress={aoPressionar} onPressIn={aoApertar} onPressOut={aoSoltar} style={[st.aba, { width: largura }]}>
      <View pointerEvents="none" style={st.miolo}>
        <Icone nome={item.icone} tamanho={25} cor={cor} />
      </View>
    </Pressable>
  );
}

export function BarraAbas({ itens, atual, aoEscolher }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduzido = useMovimentoReduzido();

  const n = itens.length;
  const barra = Math.min(width - 2 * MARGEM, larguraMax - 2 * MARGEM);
  const util = barra - 2 * RECHEIO - 2;   // 2 = a borda de 1px de cada lado
  const largura = util / n;               // todas as abas do mesmo tamanho (cada uma com bem mais de 44 px de toque)
  const indice = itens.findIndex((i) => i.id === atual);

  /* a lente: a posição (x), o "líquido" (estica na horizontal e achata na vertical) e o aperto */
  const x = useRef(new Animated.Value(Math.max(0, indice) * largura)).current;
  const esticaX = useRef(new Animated.Value(1)).current;
  const esticaY = useRef(new Animated.Value(1)).current;
  const aperto = useRef(new Animated.Value(1)).current;
  const visivel = useRef(new Animated.Value(indice >= 0 ? 1 : 0)).current;
  const anterior = useRef(indice);
  const arrastando = useRef(false);

  /* o arraste pela barra: lê sempre os valores da última renderização */
  const agora = useRef({ itens, atual, aoEscolher, largura, n, inicio: 0, reduzido });
  agora.current = { itens, atual, aoEscolher, largura, n, inicio: (width - barra) / 2 + 1 + RECHEIO, reduzido };
  const nativo = Platform.OS !== 'web';
  const escolher = (i: number) => {
    const a = agora.current;
    const it = a.itens[i];
    if (!it || it.id === a.atual) return;
    a.atual = it.id;   // já conta como a atual até a próxima renderização (não chama duas vezes a mesma aba)
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    a.aoEscolher(it.id);
  };
  const seguirDedo = (pageX: number) => {
    const a = agora.current;
    const meio = Math.max(0, Math.min(a.n * a.largura, pageX - a.inicio));   // onde o dedo está, dentro das abas
    x.setValue(Math.max(0, Math.min((a.n - 1) * a.largura, meio - a.largura / 2)));
    escolher(Math.min(a.n - 1, Math.floor(meio / a.largura)));
  };
  const arraste = useRef(PanResponder.create({
    /* só vira arraste quando o dedo anda de lado; um toque parado continua sendo um toque na aba */
    onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      arrastando.current = true;
      x.stopAnimation();
      if (!agora.current.reduzido) Animated.spring(aperto, { toValue: 1.12, useNativeDriver: nativo, stiffness: 400, damping: 18 }).start();
      seguirDedo(e.nativeEvent.pageX);
    },
    onPanResponderMove: (e) => seguirDedo(e.nativeEvent.pageX),
    onPanResponderRelease: (e) => soltarArraste(e.nativeEvent.pageX),
    onPanResponderTerminate: (e) => soltarArraste(e.nativeEvent.pageX),
  })).current;
  function soltarArraste(pageX: number) {
    const a = agora.current;
    const meio = Math.max(0, Math.min(a.n * a.largura - 1, pageX - a.inicio));
    const i = Math.min(a.n - 1, Math.floor(meio / a.largura));
    escolher(i);
    arrastando.current = false;
    anterior.current = i;
    Animated.spring(x, { toValue: i * a.largura, useNativeDriver: nativo, stiffness: 260, damping: 19, mass: 1 }).start();
    Animated.spring(aperto, { toValue: 1, useNativeDriver: nativo, stiffness: 300, damping: 14 }).start();
  }

  useEffect(() => {
    const destino = Math.max(0, indice) * largura;
    if (arrastando.current) { anterior.current = indice; return; }   // no arraste, quem move a lente é o dedo
    if (indice < 0) { Animated.timing(visivel, { toValue: 0, duration: 160, useNativeDriver: nativo }).start(); anterior.current = indice; return; }
    const de = anterior.current;
    const vinhaDeFora = de < 0;
    const andou = !vinhaDeFora && de !== indice;
    anterior.current = indice;
    if (reduzido || vinhaDeFora) {
      x.setValue(destino);
      Animated.timing(visivel, { toValue: 1, duration: 160, useNativeDriver: nativo }).start();
      return;
    }
    visivel.setValue(1);
    Animated.spring(x, { toValue: destino, useNativeDriver: nativo, stiffness: 260, damping: 19, mass: 1 }).start();
    if (andou) {
      const longe = Math.min(1, Math.abs(indice - de) / 3);   // quanto mais longe, mais estica
      Animated.sequence([
        Animated.parallel([
          Animated.timing(esticaX, { toValue: 1 + 0.18 * (0.5 + longe / 2), duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: nativo }),
          Animated.timing(esticaY, { toValue: 0.84, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: nativo }),
        ]),
        Animated.parallel([
          Animated.spring(esticaX, { toValue: 1, useNativeDriver: nativo, stiffness: 300, damping: 11 }),
          Animated.spring(esticaY, { toValue: 1, useNativeDriver: nativo, stiffness: 300, damping: 11 }),
        ]),
      ]).start();
    }
  }, [indice, largura, reduzido, x, esticaX, esticaY, visivel]);

  const apertar = () => { if (!reduzido) Animated.spring(aperto, { toValue: 1.08, useNativeDriver: nativo, stiffness: 400, damping: 18 }).start(); };
  const soltar = () => { if (!arrastando.current) Animated.spring(aperto, { toValue: 1, useNativeDriver: nativo, stiffness: 300, damping: 14 }).start(); };

  return (
    <View pointerEvents="box-none" style={[st.doca, { bottom: insets.bottom + 16 }]}>
      {/* a pílula é de vidro (Liquid Glass no iOS 26+; nos outros, o vidro translúcido de antes: componentes/Vidro.tsx) */}
      <Vidro tom={cores.barra} style={[st.barra, { width: barra, paddingHorizontal: RECHEIO }]} {...arraste.panHandlers}>
        {/* a lente de vidro, por baixo dos ícones */}
        <Animated.View pointerEvents="none" style={[st.lente, {
          width: largura, left: RECHEIO,
          opacity: visivel,
          transform: [{ translateX: x }, { scaleX: Animated.multiply(esticaX, aperto) }, { scaleY: Animated.multiply(esticaY, aperto) }],
        }]} />
        {itens.map((it) => {
          const ativo = it.id === atual;
          return (
            <Aba
              key={it.id}
              item={it}
              ativo={ativo}
              largura={largura}
              aoApertar={apertar}
              aoSoltar={soltar}
              aoPressionar={() => {
                if (ativo) return;
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                aoEscolher(it.id);
              }}
            />
          );
        })}
      </Vidro>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  doca: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  barra: {
    flexDirection: 'row', alignItems: 'center', height: ALTURA + 2 * RECHEIO + 2, borderRadius: (ALTURA + 2 * RECHEIO + 2) / 2, overflow: 'hidden',
    backgroundColor: cores.barra, borderWidth: 1, borderColor: cores.linha2, ...VIDRO,
    /* no navegador: o arraste de lado é da barra; o de pé continua rolando a página */
    ...(Platform.OS === 'web' ? { touchAction: 'pan-y' } as object : null),
    shadowColor: '#232323', shadowOpacity: cores.tinta === '255,255,255' ? 0.28 : 0.14, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  aba: { height: ALTURA, alignItems: 'center', justifyContent: 'center' },
  miolo: { alignItems: 'center', justifyContent: 'center' },
  /* a lente: vidro limpo e claro, com a borda brilhando em cima e, no navegador, um fio rosa e azul nas pontas (a refração) */
  lente: {
    position: 'absolute', top: RECHEIO, height: ALTURA, borderRadius: ALTURA / 2,
    backgroundColor: `rgba(${cores.tinta},${cores.tinta === '255,255,255' ? 0.13 : 0.08})`,
    borderWidth: 1, borderColor: `rgba(${cores.tinta},${cores.tinta === '255,255,255' ? 0.32 : 0.16})`,
    ...(Platform.OS === 'web' ? {
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), inset 2px 0 3px -1px rgba(255,120,190,0.45), inset -2px 0 3px -1px rgba(110,200,255,0.5), 0 6px 14px -6px rgba(0,0,0,0.45)',
      backdropFilter: 'blur(1.5px) saturate(200%) brightness(1.15)', WebkitBackdropFilter: 'blur(1.5px) saturate(200%) brightness(1.15)',
    } as object : { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }),
  },
}));
