/* A animação de quando a pessoa vai criar a conta ou entrar (desde 2026-12-21, pedido do dono, inspirada numa animação que ele
   mandou): o "R" do RONDO se formando, e depois a tela de entrar.
   1. Na tela preta, o RONDIN (a bolinha verde com olhinhos) nasce no meio, olha em volta, vê faíscas ao lado e pisca.
   2. Ele se encolhe e cresce de uma vez até tomar a tela inteira, num clarão verde.
   3. O verde se apaga e o R aparece sendo traçado em branco, e se enche.
   4. Um RONDIN pequeno cai no lugar da bolinha do R (a bolinha de baixo, à esquerda), quica, olha para o R e pisca; os olhos
      somem e ele fica branco: a marca está completa.
   5. A tela some e mostra a de entrar.
   Um toque em qualquer lugar (ou "Pular") vai direto para o fim. Quem pede menos movimento vê só o R, por um instante. */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BolaRondin, VERDE_RONDIN } from './BolaRondin';
import { Icone } from './Icone';
import { T } from './Ui';
import { SIMBOLO } from '../lib/marca';
import { useMovimentoReduzido } from '../lib/movimento';
import { criarVida, POSE_PARADA, RAIO_BOLA, type Pose } from '../lib/rondinVida';

/* os três pedaços do desenho do R (lib/marca.ts): o contorno de fora, o furo e a bolinha; e o comprimento de cada contorno */
const [CONTORNO, FURO] = SIMBOLO.d.split(/(?=M)/).filter(Boolean);
const COMPRIMENTO = { contorno: 865, furo: 245 };
const BOLINHA = { x: 48.5, y: 196.9, r: 46 };   // o centro e o raio da bolinha do R, nas medidas do desenho (266 x 245)

/* o relógio, em ms */
const T_ENCOLHE = 1900, T_CRESCE = 2080, T_CHEIO = 2560, T_APAGA = 3050;
const T_TRACO = 2750, T_TRACO_FIM = 3500, T_ENCHE = 3300, T_ENCHE_FIM = 3700;
const T_CAI = 3150, T_POUSA = 3600, T_PISCA = 3850, T_BRANCO = 4000, T_BRANCO_FIM = 4300;
const T_SAI = 4450, T_FIM = 4900;

const entre = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const saida = (p: number) => 1 - (1 - p) ** 3;
const entrada = (p: number) => p * p * p;
const mola = (p: number) => { const c = 1.70158; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };

export function FormacaoR({ aoTerminar }: { aoTerminar: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduzido = useMovimentoReduzido();
  const vida = useRef(criarVida(42)).current;
  const [t, setT] = useState(0);
  const [pose, setPose] = useState<Pose>(POSE_PARADA);
  const terminou = useRef(false);
  const fim = useRef(T_FIM);
  const acabar = () => { if (!terminou.current) { terminou.current = true; aoTerminar(); } };

  useEffect(() => {
    if (reduzido) { fim.current = 900; }
    let id = 0, anterior = 0, comeco = 0;
    const marcos = new Set<string>();
    const uma = (nome: string, quando: number, agora: number, f: () => void) => { if (agora >= quando && !marcos.has(nome)) { marcos.add(nome); f(); } };
    const laco = (agora: number) => {
      if (!comeco) comeco = agora;
      const tt = agora - comeco;
      const dt = anterior ? Math.min(0.1, (agora - anterior) / 1000) : 0;
      anterior = agora;
      uma('olha', 500, tt, () => vida.olhar(-0.85, 0.1, 0.5));
      uma('faiscas', 900, tt, () => vida.faiscas(-0.35, 6));
      uma('pisca1', 1500, tt, () => vida.piscar());
      uma('frente', 1700, tt, () => vida.olhar(0, 0, 0.6));
      uma('cai', T_CAI, tt, () => vida.olhar(0, 0.6, 0.5));
      uma('olhaR', T_POUSA + 100, tt, () => vida.olhar(0.9, -0.5, 1));
      uma('pisca2', T_PISCA, tt, () => vida.piscar());
      setPose(vida.passo(dt, { estado: 'quieto', nivel: 0 }));
      setT(tt);
      if (tt >= fim.current) { acabar(); return; }
      id = requestAnimationFrame(laco);
    };
    id = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduzido]);

  const pular = () => acabar();

  /* as medidas: a bola grande no começo e o R no meio da tela */
  const cx = W / 2, cy = H / 2;
  const tamBola = Math.min(W, H) * 0.34;
  const rBola = (tamBola * RAIO_BOLA) / 100;
  const diag = Math.hypot(W, H) / 2 + 20;
  const altR = Math.min(W * 0.4, H * 0.24, 260);
  const k = altR / SIMBOLO.altura;
  const x0 = cx - (SIMBOLO.largura * k) / 2, y0 = cy - altR / 2;
  const bx = x0 + BOLINHA.x * k, by = y0 + BOLINHA.y * k, br = BOLINHA.r * k;
  const tamPequena = (br / RAIO_BOLA) * 100;

  if (reduzido) {
    return (
      <View style={[StyleSheet.absoluteFill, st.tela]} accessibilityLabel="RONDO">
        <Svg width={W} height={H}>
          <G transform={`translate(${x0} ${y0}) scale(${k})`}><Path d={SIMBOLO.d} fill="#ffffff" fillRule="evenodd" /></G>
        </Svg>
      </View>
    );
  }

  /* 1. a bola grande: nasce (com mola), se encolhe e cresce até tomar a tela */
  const nasce = mola(entre(t, 0, 520));
  const encolhe = entre(t, T_ENCOLHE, T_CRESCE);
  const cresce = entrada(entre(t, T_CRESCE, T_CHEIO));
  const raioClarao = rBola + (diag - rBola) * cresce;
  const bolaGrande = t < T_CRESCE;
  const aperta = Math.sin((Math.PI / 2) * encolhe);   // ele se encolhe, como quem toma impulso
  const poseGrande: Pose = { ...pose, sx: pose.sx * (1 + 0.16 * aperta), sy: pose.sy * (1 - 0.16 * aperta) };
  /* o verde que tomou a tela se apaga */
  const apaga = saida(entre(t, T_CHEIO, T_APAGA));

  /* 2. o R: o traço corre pelo contorno e depois ele se enche de branco */
  const traco = saida(entre(t, T_TRACO, T_TRACO_FIM));
  const enche = entre(t, T_ENCHE, T_ENCHE_FIM);

  /* 3. o RONDIN pequeno cai na bolinha do R, quica e fica branco */
  const cai = entre(t, T_CAI, T_POUSA);
  const quique = entre(t, T_POUSA, T_POUSA + 380);
  const yQueda = by - (1 - cai * cai) * (H * 0.55);
  const achata = quique > 0 && quique < 1 ? Math.sin(Math.PI * quique) * Math.exp(-quique * 2) : 0;
  const posePequena: Pose = { ...pose, y: 0, sx: 1 + 0.22 * achata, sy: 1 - 0.22 * achata, halo: 0, faiscas: [], aneis: [] };
  const branco = entre(t, T_BRANCO, T_BRANCO_FIM);
  const some = entre(t, T_SAI, T_FIM);

  return (
    <Pressable onPress={pular} accessible={false} style={[StyleSheet.absoluteFill, st.tela, { opacity: 1 - some }]}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="clarao" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={VERDE_RONDIN.meio} />
            <Stop offset="0.78" stopColor={VERDE_RONDIN.meio} />
            <Stop offset="0.93" stopColor={VERDE_RONDIN.luz} />
            <Stop offset="1" stopColor="#86efac" stopOpacity="0.6" />
          </RadialGradient>
        </Defs>
        {/* o clarão: a bola que cresce até tomar a tela, e depois se apaga */}
        {!bolaGrande && apaga < 1 ? <Circle cx={cx} cy={cy} r={raioClarao} fill="url(#clarao)" opacity={1 - apaga} /> : null}
        {!bolaGrande && t < T_CHEIO + 40 ? (
          /* os olhos crescem junto e somem logo no começo do clarão */
          <G opacity={Math.max(0, 1 - cresce * 3)} transform={`translate(${cx} ${cy}) scale(${raioClarao / RAIO_BOLA})`}>
            {[-1, 1].map((lado) => <Rect key={lado} x={-2.7} y={-7} width={5.4} height={14} rx={2.7} fill={VERDE_RONDIN.olho} transform={`translate(${lado * 6.4} ${-RAIO_BOLA * 0.1}) rotate(14)`} />)}
          </G>
        ) : null}
        {/* o R: o contorno traçado e o preenchimento */}
        {t >= T_TRACO ? (
          <G transform={`translate(${x0} ${y0}) scale(${k})`}>
            <Path d={`${CONTORNO}${FURO}`} fill="#ffffff" fillRule="evenodd" opacity={enche} />
            <Path d={CONTORNO} fill="none" stroke="#ffffff" strokeWidth={3 / Math.max(0.4, k)} strokeLinejoin="round"
              strokeDasharray={[COMPRIMENTO.contorno, COMPRIMENTO.contorno]} strokeDashoffset={COMPRIMENTO.contorno * (1 - traco)} opacity={1 - enche * 0.6} />
            <Path d={FURO} fill="none" stroke="#ffffff" strokeWidth={3 / Math.max(0.4, k)} strokeLinejoin="round"
              strokeDasharray={[COMPRIMENTO.furo, COMPRIMENTO.furo]} strokeDashoffset={COMPRIMENTO.furo * (1 - traco)} opacity={1 - enche * 0.6} />
          </G>
        ) : null}
        {/* a bolinha do R ficando branca, por cima do RONDIN pequeno */}
        {branco > 0 ? <Circle cx={bx} cy={by} r={br * (1 - 0.04 * (1 - branco))} fill="#ffffff" opacity={branco} /> : null}
      </Svg>

      {/* o RONDIN grande, no meio, antes do clarão */}
      {bolaGrande ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: cx - tamBola / 2, top: cy - tamBola / 2, opacity: Math.min(1, nasce * 1.4), transform: [{ scale: Math.max(0.01, nasce) }] }}>
          <BolaRondin tamanho={tamBola} pose={poseGrande} hud />
        </View>
      ) : null}
      {/* o RONDIN pequeno, caindo na bolinha do R */}
      {t >= T_CAI && branco < 1 ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: bx - tamPequena / 2, top: yQueda - tamPequena / 2 }}>
          <BolaRondin tamanho={tamPequena} pose={posePequena} semOlhos={branco > 0.5} />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button" accessibilityLabel="Pular" onPress={pular} hitSlop={8}
        style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [st.pular, { top: insets.top + 14 }, (hovered || pressed) && { backgroundColor: 'rgba(255,255,255,0.16)' }]}
      >
        <T tam={13.5} peso="500" cor="#ffffff">Pular</T>
        <Icone nome="setaDireita" tamanho={15} cor="#ffffff" />
      </Pressable>
    </Pressable>
  );
}

const st = StyleSheet.create({
  tela: { backgroundColor: '#000000', zIndex: 1000 },
  pular: {
    position: 'absolute', left: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingLeft: 14, paddingRight: 10,
    borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.08)',
  },
});
