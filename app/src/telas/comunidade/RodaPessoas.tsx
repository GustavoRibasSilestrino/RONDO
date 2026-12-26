/* Seguidores e seguindo (desde 2026-12-26, pedido do dono, com um vídeo de referência): em vez de uma lista, uma tela por cima do perfil
   com a foto de cada pessoa num DISCO, em pé numa roda vertical. Rolando, os discos sobem de baixo para cima: o do meio vira de
   frente, grande, com o nome pequeno embaixo; os outros ficam deitados e somem nas pontas.
   - tocar no disco do meio abre o perfil; tocar em outro traz ele para o meio;
   - a lupa à direita procura (no servidor, em toda a lista), e só os discos de quem foi achado aparecem;
   - no pé, o @, o Seguir e uma régua de traços que mostra em que ponto da lista a pessoa está (tocar nela pula para lá).
   Tudo anda só com o dedo: nada se mexe sozinho. Para quem pede menos movimento no aparelho, os discos não giram. */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lerSeguidores, lerSeguindo, type Pessoa } from '../../api/social';
import { FundoVidro, temaEscuro } from '../../componentes/FundoVidro';
import { BotaoFechar } from '../../componentes/Janela';
import { Botao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { contarJanela } from '../../lib/janelas';
import { useMovimentoDoAparelho } from '../../lib/movimento';
import { cores, estilos, FONTE } from '../../tema';
import { Avatar } from './Avatar';
import { BotaoSeguir } from './Seguir';
import { arrobaDe } from './util';

const web = Platform.OS === 'web';
const PASSO = 64;     // quanto se rola por pessoa
const LONGE = 34;     // a distância entre os discos deitados
const ACIMA = 104;    // do meio ao primeiro de cima
const JANELA = 9;     // quantos discos são desenhados de cada lado
const TOPO = 64;

/* cada disco, conforme a distância do meio (-1 = já passou para cima; 1 = o próximo, embaixo) */
const D = [-JANELA, -6, -2, -1, -0.5, 0, 0.5, 1, 2, 6, JANELA];
/* do meio ao primeiro de baixo: metade do disco, o lugar do nome e metade do disco deitado */
const abaixoDe = (disco: number) => Math.round(disco * 0.68 + 44);
const alturas = (abaixo: number) => D.map((d) => (d === 0 ? 0 : d === -0.5 ? -ACIMA * 0.56 : d === 0.5 ? abaixo * 0.56 : d < 0 ? -(ACIMA + (-d - 1) * LONGE) : abaixo + (d - 1) * LONGE));
const ESCALA = [0.5, 0.58, 0.65, 0.67, 0.84, 1, 0.84, 0.67, 0.65, 0.58, 0.5];
const GIRO = [60, 60, 60, 58, 33, 0, -33, -58, -60, -60, -60];
const SOMBRA = [0.8, 0.66, 0.42, 0.3, 0.12, 0, 0.12, 0.3, 0.42, 0.66, 0.8];

type Alvo = { id: number; tipo: 'seguidores' | 'seguindo'; titulo: string; vazio: string };

export function RodaPessoas({ alvo, aoFechar, aoAbrir }: { alvo: Alvo | null; aoFechar: () => void; aoAbrir: (p: Pessoa) => void }) {
  if (!alvo) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={aoFechar} statusBarTranslucent>
      <Conteudo alvo={alvo} aoFechar={aoFechar} aoAbrir={aoAbrir} />
    </Modal>
  );
}

function Conteudo({ alvo, aoFechar, aoAbrir }: { alvo: Alvo; aoFechar: () => void; aoAbrir: (p: Pessoa) => void }) {
  const insets = useSafeAreaInsets();
  const parado = useMovimentoDoAparelho();
  const [buscando, setBuscando] = useState(false);
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [atual, setAtual] = useState(0);
  const y = useRef(new Animated.Value(0)).current;
  const rolagem = useRef<React.ElementRef<typeof ScrollView>>(null);
  const caixa = useRef<React.ElementRef<typeof View>>(null);
  useEffect(() => contarJanela(), []);
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim().replace(/^@/, '')), 250); return () => clearTimeout(t); }, [texto]);

  const lista = useLista((c) => (alvo.tipo === 'seguidores' ? lerSeguidores(alvo.id, c, q) : lerSeguindo(alvo.id, c, q)), [alvo.id, alvo.tipo, q]);
  const gente = lista.itens;
  const total = gente.length;
  const i0 = Math.min(atual, Math.max(0, total - 1));
  const pessoa = gente[i0];
  /* trocou a busca: a roda volta para o começo */
  useEffect(() => { setAtual(0); y.setValue(0); rolagem.current?.scrollTo({ y: 0, animated: false }); }, [q, y]);
  /* perto do fim, pede mais gente */
  const { temMais, maisItens } = lista;
  useEffect(() => { if (temMais && atual > total - 12) maisItens(); });

  const aoRolar = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
    useNativeDriver: !web,
    listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => setAtual(Math.max(0, Math.round(e.nativeEvent.contentOffset.y / PASSO))),
  }), [y]);
  const irPara = (i: number) => rolagem.current?.scrollTo({ y: Math.max(0, Math.min(total - 1, i)) * PASSO, animated: !parado });

  const disco = Math.round(Math.min(area.w * 0.46, area.h * 0.36, 190));
  const abaixo = abaixoDe(disco), Y = alturas(abaixo);
  const meio = area.h / 2 - 20;   // um pouco acima do centro: embaixo ainda vem o nome
  /* que disco foi tocado: pela altura do toque. O teclado e o leitor de tela não têm altura: valem a pessoa em foco */
  const tocar = (i: number, e: GestureResponderEvent) => {
    const pagina = (e.nativeEvent as { pageY?: number }).pageY;
    if (!pagina) { aoAbrir(gente[i]); return; }
    caixa.current?.measureInWindow((_x, topo) => {
      const d = pagina - topo - meio;
      const alcance = (disco * 0.67 * 0.5) / 2;   // meia altura de um disco deitado
      const passo = Math.abs(d) <= disco / 2 ? 0 : d < 0 ? -1 - Math.max(0, Math.round((-d - ACIMA - alcance / 2) / LONGE)) : 1 + Math.max(0, Math.round((d - abaixo - alcance / 2) / LONGE));
      const alvoToque = i0 + passo;
      if (alvoToque < 0 || alvoToque >= total) return;
      if (passo === 0) aoAbrir(gente[i0]); else irPara(alvoToque);
    });
  };

  const de = Math.max(0, i0 - JANELA), ate = Math.min(total, i0 + JANELA + 1);
  const quando = (i: number, saida: number[] | string[]) => y.interpolate({ inputRange: D.map((d) => (i - d) * PASSO).reverse(), outputRange: [...saida].reverse() as number[], extrapolate: 'clamp' });
  const fecharBusca = () => { setBuscando(false); setTexto(''); setQ(''); };

  return (
    <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <FundoVidro />
      {/* a cor da foto do meio, bem borrada, tingindo a tela: troca aos poucos, junto com a rolagem */}
      {[i0 - 1, i0, i0 + 1].map((i) => (gente[i]?.foto ? (
        <Animated.View key={gente[i].id} pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', opacity: y.interpolate({ inputRange: [(i - 1) * PASSO, i * PASSO, (i + 1) * PASSO], outputRange: [0, temaEscuro() ? 0.24 : 0.26, 0], extrapolate: 'clamp' }) }]}>
          <Image source={{ uri: gente[i].foto! }} blurRadius={web ? 14 : 30} resizeMode="cover" accessibilityIgnoresInvertColors style={{ position: 'absolute', left: '37.5%', top: '37.5%', width: '25%', height: '25%', transform: [{ scale: 5 }] }} />
        </Animated.View>
      ) : null))}
      <LinearGradient pointerEvents="none" colors={temaEscuro() ? ['rgba(4,5,4,0.75)', 'rgba(4,5,4,0.12)', 'rgba(4,5,4,0.12)', 'rgba(4,5,4,0.86)'] : ['rgba(246,248,246,0.75)', 'rgba(246,248,246,0.2)', 'rgba(246,248,246,0.2)', 'rgba(246,248,246,0.9)']} locations={[0, 0.3, 0.6, 1]} style={StyleSheet.absoluteFill} />

      <View style={[st.topo, { marginTop: insets.top }]}>
        <BotaoFechar icone="voltar" rotulo="Voltar para o perfil" aoPressionar={aoFechar} />
        {buscando ? (
          <TextInput value={texto} onChangeText={setTexto} autoFocus autoCapitalize="none" autoCorrect={false} placeholder="Nome ou @" placeholderTextColor={cores.texto2} selectionColor={cores.destaque} accessibilityLabel={`Procurar em ${alvo.titulo}`} style={st.campo} />
        ) : <View accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}><T tam={17} peso="500" centro linhas={1} style={{ letterSpacing: -0.2 }}>{alvo.titulo}</T></View>}
        <BotaoFechar icone={buscando ? 'fechar' : 'busca'} rotulo={buscando ? 'Fechar a busca' : 'Procurar uma pessoa'} aoPressionar={buscando ? fecharBusca : () => setBuscando(true)} />
      </View>

      <View ref={caixa} style={st.palco} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {area.h > 0 && total > 0 ? (
          <>
            <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[StyleSheet.absoluteFill, st.mascara]}>
                {gente.slice(de, ate).map((p, k) => {
                  const i = de + k;
                  return (
                    <Animated.View key={p.id} style={{
                      position: 'absolute', left: (area.w - disco) / 2, top: meio - disco / 2, width: disco, height: disco, zIndex: 100 - Math.abs(i - i0),
                      transform: [{ translateY: quando(i, Y) }, { perspective: 800 }, { rotateX: parado ? '0deg' : quando(i, GIRO.map((g) => `${g}deg`)) }, { scale: quando(i, ESCALA) }] as object[] as never,
                    }}>
                      <View style={[st.disco, { borderRadius: disco / 2 }]}>
                        <Avatar nome={p.nome} voce={p.voce} tamanho={disco} foto={p.foto ?? undefined} />
                        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: temaEscuro() ? '#050805' : '#eef2ee', opacity: quando(i, SOMBRA) }]} />
                      </View>
                    </Animated.View>
                  );
                })}
              </View>
              {/* o nome, pequeno, embaixo do disco: aparece quando ele chega ao meio */}
              {[i0 - 1, i0, i0 + 1].map((i) => (gente[i] ? (
                <Animated.View key={gente[i].id} style={{ position: 'absolute', left: 24, right: 24, top: meio + disco / 2 + 9, zIndex: 200, opacity: y.interpolate({ inputRange: [(i - 0.45) * PASSO, i * PASSO, (i + 0.45) * PASSO], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }}>
                  <T tam={13} peso="500" centro linhas={1}>{gente[i].voce ? 'Você' : gente[i].nome}</T>
                </Animated.View>
              ) : null))}
            </View>
            {/* quem rola é esta camada, por cima dos discos: um espaço por pessoa, que também é o alvo do toque e do leitor de tela */}
            <Animated.ScrollView
              ref={rolagem as never} style={[StyleSheet.absoluteFill, web && ({ scrollSnapType: 'y mandatory', overscrollBehavior: 'contain' } as object)]} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
              onScroll={aoRolar} snapToInterval={PASSO} decelerationRate="fast" contentContainerStyle={{ paddingVertical: (area.h - PASSO) / 2 }}
            >
              {gente.map((p, i) => (
                <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${p.voce ? 'você' : p.nome}`} onPress={(e) => tocar(i, e)}
                  style={[{ height: PASSO }, web && ({ scrollSnapAlign: 'center', outlineStyle: 'none' } as object)]} />
              ))}
            </Animated.ScrollView>
          </>
        ) : total === 0 ? (
          <View style={st.vazio}>
            <T tam={16} centro cor={cores.texto2} style={{ lineHeight: 24 }}>{lista.erro || (lista.carregando ? 'Carregando...' : q ? 'Ninguém com esse nome.' : alvo.vazio)}</T>
            {lista.erro ? <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={lista.recarregar} style={{ marginTop: 16 }} /> : null}
          </View>
        ) : null}
      </View>

      <View style={[st.pe, { paddingBottom: Math.max(insets.bottom, 12) + 18 }]}>
        {pessoa ? (
          <View style={st.linhaPe}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T tam={15} peso="400" linhas={1}>@{pessoa.arroba ?? arrobaDe(pessoa.nome)}</T>
              <T tam={13} cor={cores.texto2} linhas={1}>{i0 + 1} de {temMais ? `mais de ${total}` : total}</T>
            </View>
            {pessoa.voce ? null : <BotaoSeguir key={pessoa.id} pessoa={pessoa} />}
          </View>
        ) : null}
        {total >= 3 ? <Regua total={total} atual={i0} largura={Math.min(area.w, 560) - 40} aoIr={irPara} /> : null}
      </View>
    </View>
  );
}

/* a régua: um traço por pessoa (ou por grupo, nas listas longas); os traços crescem em volta de onde a pessoa está */
function Regua({ total, atual, largura, aoIr }: { total: number; atual: number; largura: number; aoIr: (i: number) => void }) {
  const n = Math.min(total, Math.max(3, Math.floor(largura / 8)));
  const aqui = total > 1 ? (atual / (total - 1)) * (n - 1) : 0;
  return (
    <View style={st.regua} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, k) => {
        const perto = Math.max(0, 1 - Math.abs(k - aqui) / 4);
        return (
          <Pressable key={k} focusable={false} onPress={() => aoIr(Math.round((k / (n - 1)) * (total - 1)))} style={st.traco}>
            <View style={{ width: 2.5, borderRadius: 2, height: 9 + 21 * perto * perto, backgroundColor: perto > 0.88 ? '#22c55e' : `rgba(${cores.tinta},${0.24 + 0.5 * perto})` }} />
          </Pressable>
        );
      })}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: 10, height: TOPO, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20 },
  campo: { flex: 1, minWidth: 0, height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: `rgba(${cores.tinta},0.1)`, color: cores.texto, fontSize: 16, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  palco: { flex: 1, overflow: 'hidden' },
  mascara: { ...({ maskImage: 'linear-gradient(to bottom, transparent 0%, #000 20%, #000 80%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 20%, #000 80%, transparent 100%)' } as object) },
  disco: { flex: 1, overflow: 'hidden', borderWidth: 1, borderColor: `rgba(${cores.tinta},0.28)`, boxShadow: '0 18px 40px -18px rgba(0,0,0,0.9)' },
  vazio: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  pe: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, gap: 14, minHeight: 72 },
  linhaPe: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  regua: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44 },
  traco: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
