/* Estrutura das telas: coluna rolável (Tela), painel que sobe de baixo (Folha) e aviso rápido (Aviso). */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutLargo } from '../lib/largura';
import { useColuna } from '../lib/coluna';
import { definirRolagem } from '../lib/rolagem';
import { cores, larguraMax, raio, estilos, VIDRO } from '../tema';
import { T } from './Ui';

/* ---------- Tela ---------- */
/* `semCabecalho`: nada fica fixo no alto (as abas Treinos, Comunidade, Dieta e Perfil): o conteúdo começa perto do topo.
   `compacto`: o Feed, logo abaixo da barra transparente com o nome RONDO. Sem os dois: as telas de dentro, abaixo da seta e da foto. */
export function Tela({ children, comDoca = true, animada = true, compacto = false, semCabecalho = false }: { children: React.ReactNode; comDoca?: boolean; animada?: boolean; compacto?: boolean; semCabecalho?: boolean }) {
  const insets = useSafeAreaInsets();
  const { largo } = useLayoutLargo();   // computador: sem cabeçalho em cima nem barra embaixo
  useEffect(() => { definirRolagem(0); }, []);   // tela nova: começa no topo, então o nome do cabeçalho aparece
  /* a tela entra subindo e aparecendo (animada={false}: a tela coreografa a própria entrada) */
  const entrada = useRef(new Animated.Value(animada ? 0 : 1)).current;
  const [entrou, setEntrou] = useState(!animada);
  useEffect(() => {
    if (!animada) return;
    Animated.timing(entrada, { toValue: 1, duration: 520, easing: Easing.out(Easing.exp), useNativeDriver: Platform.OS !== 'web' }).start(() => setEntrou(true));
  }, [entrada, animada]);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + (largo ? (semCabecalho ? 14 : compacto ? 24 : 32) : semCabecalho ? 10 : comDoca ? 56 + (compacto ? 6 : 12) : 24), paddingBottom: insets.bottom + (largo ? 56 : comDoca ? 120 : 40), alignItems: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => definirRolagem(e.nativeEvent.contentOffset.y)}
      >
        <Animated.View
          style={entrou ? { width: '100%', maxWidth: larguraMax, paddingHorizontal: 20 } : {
            width: '100%', maxWidth: larguraMax, paddingHorizontal: 20, opacity: entrada,
            transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
          }}
        >
          {children}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

/* ---------- Folha: painel que sobe de baixo ---------- */
export function Folha({ aberta, aoFechar, titulo, children }: { aberta: boolean; aoFechar: () => void; titulo?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  /* no computador, centralizada na coluna do conteúdo (entre o menu lateral e o painel da direita), alinhada com os textos de trás */
  const { largo } = useLayoutLargo();
  const coluna = useColuna();
  const naColuna = largo && coluna ? { alignSelf: 'flex-start' as const, width: Math.min(coluna.w, larguraMax), marginLeft: coluna.x + (coluna.w - Math.min(coluna.w, larguraMax)) / 2 } : null;
  /* garantia de saída: o Modal só se desmonta quando o sistema avisa que a animação terminou; se esse aviso não vier
     (janela em segundo plano, por exemplo), a folha ficaria aberta por cima de tudo. Passados 400 ms, ela sai de qualquer jeito. */
  const [montada, setMontada] = useState(aberta);
  useEffect(() => {
    if (aberta) { setMontada(true); return undefined; }
    const t = setTimeout(() => setMontada(false), 400);
    return () => clearTimeout(t);
  }, [aberta]);
  /* arrastar para baixo fecha a folha: pela alça e pelo título (no navegador e no aparelho) e, no aparelho, por qualquer ponto
     quando o conteúdo está no topo. Passando de ~90 px (ou de um arremesso rápido) ela sai; senão, volta ao lugar. Um toque na alça também fecha. */
  const arraste = useRef(new Animated.Value(0)).current;
  const nativo = Platform.OS !== 'web';
  const fecharRef = useRef(aoFechar);
  fecharRef.current = aoFechar;
  const noTopo = useRef(true);   // o conteúdo da folha está rolado até o topo
  useEffect(() => { if (aberta) arraste.setValue(0); }, [aberta, arraste]);
  const voltarAoLugar = () => Animated.spring(arraste, { toValue: 0, useNativeDriver: nativo, bounciness: 5 }).start();
  const criarArraste = (capturar: boolean) => PanResponder.create({
    onStartShouldSetPanResponder: () => !capturar,
    onMoveShouldSetPanResponder: (_e, g) => !capturar && Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
    onMoveShouldSetPanResponderCapture: (_e, g) => capturar && noTopo.current && g.dy > 10 && g.dy > Math.abs(g.dx) * 1.5,
    onPanResponderMove: (_e, g) => { arraste.setValue(Math.max(0, g.dy)); },
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dy) < 4 && Math.abs(g.dx) < 4) { fecharRef.current(); return; }   // só um toque
      if (g.dy > 90 || g.vy > 0.9) Animated.timing(arraste, { toValue: 700, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: nativo }).start(() => fecharRef.current());
      else voltarAoLugar();
    },
    onPanResponderTerminate: voltarAoLugar,
    onPanResponderTerminationRequest: () => false,
  });
  const arrasteAlca = useRef(criarArraste(false)).current;      // a alça e o título
  const arrasteCorpo = useRef(criarArraste(true)).current;      // o resto da folha, só no aparelho e só com o conteúdo no topo
  if (!montada && !aberta) return null;
  return (
    <Modal visible={aberta} transparent animationType="slide" onRequestClose={aoFechar} statusBarTranslucent>
      <View style={st.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={aoFechar} accessibilityLabel="Fechar" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[st.espaco, naColuna]} pointerEvents="box-none">
          <Animated.View style={[st.corpo, { paddingBottom: insets.bottom + 18, transform: [{ translateY: arraste }] }]} {...(nativo ? arrasteCorpo.panHandlers : {})}>
            <View {...arrasteAlca.panHandlers} accessibilityLabel="Arraste para baixo para fechar" style={[st.zonaAlca, !nativo && ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object)]}>
              <View style={st.alca} />
              {titulo ? <T tam={22} peso="300" style={{ marginBottom: 14, letterSpacing: -0.4 }}>{titulo}</T> : null}
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
              onScroll={(e) => { noTopo.current = e.nativeEvent.contentOffset.y <= 0; }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/* ---------- Aviso: mensagem rápida acima do menu ---------- */
const AvisoContexto = createContext<(mensagem: string) => void>(() => {});
export const useAviso = () => useContext(AvisoContexto);

export function AvisoProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mensagem, setMensagem] = useState('');
  const opacidade = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nativo = Platform.OS !== 'web';

  const avisar = useCallback((m: string) => {
    setMensagem(m);
    Animated.timing(opacidade, { toValue: 1, duration: 180, useNativeDriver: nativo }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(opacidade, { toValue: 0, duration: 240, useNativeDriver: nativo }).start(), 2600);
  }, [opacidade, nativo]);

  return (
    <AvisoContexto.Provider value={avisar}>
      {children}
      <Animated.View pointerEvents="none" style={[st.aviso, { bottom: insets.bottom + 86, opacity: opacidade }]}>
        <T tam={13} peso="400" centro>{mensagem}</T>
      </Animated.View>
    </AvisoContexto.Provider>
  );
}

const st = estilos(() => StyleSheet.create({
  /* sem tela escura por trás: ela subia junto com o painel e escurecia tudo; o toque fora ainda fecha */
  fundo: { flex: 1, backgroundColor: 'transparent', justifyContent: 'flex-end' },
  espaco: { width: '100%', maxWidth: larguraMax, alignSelf: 'center' },
  corpo: { backgroundColor: cores.painel, borderColor: cores.linha2, borderWidth: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 12, ...VIDRO, ...({ boxShadow: '0 -10px 40px rgba(0,0,0,0.5)' } as object) },
  zonaAlca: { marginHorizontal: -22, paddingHorizontal: 22, paddingTop: 4 },   // a área de pegar: alça e título, de ponta a ponta
  alca: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: cores.linha2, marginTop: 6, marginBottom: 16 },
  aviso: { position: 'absolute', left: 24, right: 24, alignSelf: 'center', maxWidth: 420, backgroundColor: cores.aviso, borderColor: cores.linha2, borderWidth: 1, borderRadius: raio.pilula, paddingVertical: 12, paddingHorizontal: 20, boxShadow: '0 16px 34px -14px rgba(0,0,0,0.9)' },
}));
