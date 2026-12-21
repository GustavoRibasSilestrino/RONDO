/* O RONDIN: um agente que conversa com a pessoa para entrar ou criar a conta. Ele começa perguntando a língua (português,
   inglês ou espanhol) e conversa nela até o fim, fala cada pergunta em voz alta (a legenda vai surgindo palavra por palavra embaixo do orbe) e mostra as opções ou o
   campo para responder. No cadastro, as respostas viram o perfil da conta (altura, peso, objetivo, rotina...) e são
   salvas no servidor junto com ela. O roteiro está em lib/rondinRoteiro.ts e a voz em lib/rondinVoz.ts.

   A tela é limpa: o orbe dentro da moldura de instrumento (componentes/Orbe), a pergunta, as respostas e, no cadastro, um
   contador discreto no alto ("3 / 16"). Não há espera entre as perguntas: as respostas aparecem junto com a pergunta, enquanto ele
   ainda fala, e responder corta a fala. Uma seta no canto de cima, à esquerda, volta para a pergunta anterior. E ela responde:
   o orbe acompanha o cursor e solta uma onda a cada tecla; tocar nele pula a fala ou repete a pergunta; no computador as
   opções têm atalho de teclado (1 a 9, e Enter para continuar).
   Tamanho: no navegador a coluna inteira escala com a janela (`k`), para caber sem rolar e nunca ficar gigante.
   Desde 2026-12-18 (pedido do dono, inspirado no onboarding do Fitfolio, com as cores do RONDO): no computador a tela é
   DIVIDIDA. À esquerda só a foto da primeira tela do site (o mascote na rocha olhando as montanhas) com o R do RONDO, branco,
   no meio dela; à direita as perguntas: no alto voltar, a barra de progresso e "3 de 17"; o RONDIN bem pequeno, no meio, em
   cima da pergunta, que se forma palavra por palavra enquanto ele fala; os cartões de resposta; e, no pé, o aviso de que as
   respostas ficam protegidas. No celular é só a coluna da direita. Os textos ficam em letra fina; a pergunta fica centralizada, embaixo do RONDIN (pedido do dono, 2026-12-21).
   Desde 2026-12-21 (pedido do dono, com um cartão de cadastro de viagem como modelo de layout): o fundo é a foto da trilha
   na serra com o R do RONDO (assets/cenas/trilha-r.webp), desfocada e escurecida. Por cima, um cartão de vidro escuro de
   cantos bem redondos: a borda de vidro em volta, as perguntas à esquerda e, no computador, a mesma foto nítida à direita,
   num painel de cantos redondos dentro do cartão. No celular o cartão ocupa a tela, com uma margem de vidro, sem a foto. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrecisaCodigo, acordarServidor, cadastrar, entrar, nomeEstaLivre } from '../api/conta';
import { concluirCadastroSocial, type ResultadoSocial } from '../api/loginSocial';
import { BotoesSociais, temLoginSocial } from '../componentes/BotoesSociais';
import { CampoFlutuante, CampoRef } from '../componentes/CampoFlutuante';
import { Icone } from '../componentes/Icone';
import { Orbe } from '../componentes/Orbe';
import { Botao, T } from '../componentes/Ui';
import { useLayoutLargo } from '../lib/largura';
import { useMovimentoDoAparelho, useMovimentoReduzido } from '../lib/movimento';
import { EstadoOrbe } from '../lib/orbe';
import { Dita, Opcao, Passo, Respostas, emailValido, falasDe, lerData, mascararData, montarPerfil, passosCadastro, passosEntrar, primeiroNome, trechosDe } from '../lib/rondinRoteiro';
import { TEXTOS, traduzirErro } from '../lib/rondinTextos';
import { SOTAQUES, Sotaque, acabouDeLiberarSom, falar, parar, sotaquePadrao, useSomBloqueado } from '../lib/rondinVoz';
import { CINZA_SOBRE, escuro as cores, estilos } from '../tema';
import type { Estado, Usuario } from '../tipos';
import { RecuperarSenha } from './RecuperarSenha';
import { ForcaSenha } from '../componentes/ForcaSenha';
import { senhaAtende } from '../lib/forcaSenha';
import { SITE } from './Login';

export type Modo = 'entrar' | 'cadastro';
/* o que ele diz: um texto, ou um modelo com lugares para o nome e os números ("Prazer, {nome}!") */
type Fala = string | Dita;
type AoEntrar = (usuario: Usuario, extra?: Partial<Estado>) => void;

/* ---------- uma palavra da legenda: aparece esmaecendo, sem pulo ----------
   No navegador a transição é de CSS (o próprio navegador anima, sem refazer o React a cada quadro); no aparelho, Animated com o driver nativo.
   Memorizada: só a palavra que mudou é redesenhada, não a frase inteira. */
const DURACAO_FADE = 180;   // curto: a palavra surge rápido, sem ficar meio apagada esperando
const Palavra = React.memo(function Palavra({ texto, visivel, destaque, reduzido }: { texto: string; visivel: boolean; destaque: boolean; reduzido: boolean }) {
  const op = useRef(new Animated.Value(visivel ? 1 : 0)).current;
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (reduzido) { op.setValue(visivel ? 1 : 0); return; }
    Animated.timing(op, { toValue: visivel ? 1 : 0, duration: DURACAO_FADE, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [visivel, reduzido, op]);
  const cor = destaque ? cores.destaque2 : cores.texto;
  if (Platform.OS === 'web') {
    const transicao = reduzido ? null : ({ transition: `opacity ${DURACAO_FADE}ms ease-out, color ${DURACAO_FADE}ms ease-out`, willChange: 'opacity' } as object);
    return <T tam={23} peso="200" cor={cor} style={[{ opacity: visivel ? 1 : 0, lineHeight: 31, letterSpacing: -0.4 }, transicao]}>{texto}</T>;
  }
  return <Animated.View style={{ opacity: op }}><T tam={23} peso="200" cor={cor} style={{ lineHeight: 31, letterSpacing: -0.4 }}>{texto}</T></Animated.View>;
});

/* ---------- a legenda: as palavras surgem no ritmo da fala; a última fica em destaque ---------- */
export function Legenda({ largo, texto, chave, taxa, duracaoMs, indiceVoz, completa, aoCompletar, esquerda }: { largo: boolean; texto: string; chave: number; taxa: number; duracaoMs: number; indiceVoz: number; completa: boolean; aoCompletar: () => void; esquerda?: boolean }) {
  const palavras = useMemo(() => texto.split(/\s+/).filter(Boolean), [texto]);
  const inicios = useMemo(() => { let i = 0; return palavras.map((p) => { const o = texto.indexOf(p, i); i = o + p.length; return o; }); }, [palavras, texto]);
  const [n, setN] = useState(0);
  const [alvo, setAlvo] = useState(0);   // até onde a voz já chegou, em palavras: a legenda alcança de pouco em pouco, nunca de uma vez
  const reduzido = useMovimentoReduzido();
  const fim = useRef(aoCompletar);
  fim.current = aoCompletar;

  useEffect(() => {   // fala nova: recomeça
    setN(0);
    setAlvo(0);
  }, [chave]);

  useEffect(() => {   // o relógio: uma palavra por vez, mais devagar se a palavra for longa
    if (completa || reduzido) { setN(palavras.length); return undefined; }
    if (n >= palavras.length) return undefined;
    const total = palavras.reduce((a, p) => a + p.length + 1, 0);
    /* com o áudio pronto, o tempo de cada palavra vem da duração real; sem ele, uma estimativa */
    const normal = duracaoMs > 0
      ? (n === 0 ? 60 : (duracaoMs * 0.96 * (palavras[n - 1].length + 1)) / total)
      : (n === 0 ? 60 : 95 + 30 * palavras[n - 1].length) / Math.max(0.6, taxa);
    /* a voz já passou desta palavra: ela surge logo em seguida, mas uma de cada vez (antes entravam várias juntas, de uma vez) */
    const espera = n < alvo ? Math.min(normal, 55) : normal;
    const id = setTimeout(() => setN((v) => v + 1), espera);
    return () => clearTimeout(id);
  }, [n, alvo, palavras, taxa, duracaoMs, completa, reduzido]);

  useEffect(() => {   // a voz avisou onde está: a legenda não fica atrás dela
    if (indiceVoz < 0) return;
    const ate = inicios.filter((o) => o <= indiceVoz + 1).length;
    setAlvo((v) => Math.max(v, Math.min(ate, palavras.length)));
  }, [indiceVoz, inicios, palavras.length]);

  useEffect(() => {
    if (palavras.length && n >= palavras.length) { const id = setTimeout(() => fim.current(), 280); return () => clearTimeout(id); }
    return undefined;
  }, [n, palavras.length, chave]);

  return (
    <View accessible accessibilityLabel={texto} accessibilityLiveRegion="polite" style={[st.legenda, largo && { minHeight: 62 }, esquerda && st.legendaEsquerda]}>
      {palavras.map((p, i) => (
        <Palavra key={`${chave}-${i}`} texto={`${p}${i < palavras.length - 1 ? ' ' : ''}`} visivel={i < n} destaque={i === n - 1} reduzido={reduzido} />
      ))}
    </View>
  );
}

const TINTA = '#0a0a0a';   // o texto sobre a caixa branca (a opção marcada)

/* ---------- uma opção para tocar ---------- */
function Pilula({ opcao, marcada, aoPressionar, tecla, multi }: { opcao: Opcao; marcada?: boolean; aoPressionar: () => void; tecla?: number; multi?: boolean }) {
  /* desde 2026-12-18 (pedido do dono, inspirado no onboarding do fitfolio, sem copiar): cada resposta é um cartão escuro da
     largura da coluna, com o número da tecla num quadradinho à esquerda e a marcação à direita (bolinha; quadradinho nas de
     várias respostas). Marcada, o cartão clareia e a marcação fica branca com o "ok" (o preto e branco do app) */
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'button'} accessibilityState={multi ? { checked: !!marcada } : { selected: !!marcada }} accessibilityLabel={opcao.nota ? `${opcao.rotulo}, ${opcao.nota}` : opcao.rotulo}
      onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.pilula, hovered && !marcada && st.pilulaSobre, marcada && st.pilulaMarcada, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}
    >
      {tecla ? <View style={[st.tecla, marcada && st.teclaMarcada]}><T tam={12} peso="400" cor={marcada ? '#ffffff' : cores.texto2}>{tecla}</T></View> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T tam={15} peso="300" cor={cores.texto}>{opcao.rotulo}</T>
        {opcao.nota ? <T tam={12} cor={cores.texto3} style={{ marginTop: 2 }}>{opcao.nota}</T> : null}
      </View>
      <View style={[st.marca, multi && st.marcaQuadrada, marcada && st.marcaFeita]}>
        {marcada ? <Icone nome="ok" tamanho={13} cor={TINTA} espessura={2.6} /> : null}
      </View>
    </Pressable>
  );
}

/* a foto da trilha na serra com o R do RONDO no meio (pedido do dono, 2026-12-21): o fundo da tela, desfocado, e o painel da
   direita do cartão, nítido, no computador. O R já vem na foto. */
const FOTO_TRILHA = require('../../assets/cenas/trilha-r.webp');

/* o fundo: a foto cobrindo a tela, desfocada e escurecida, para o cartão de vidro ler por cima */
function FundoTrilha() {
  return (
    <View style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={FOTO_TRILHA} blurRadius={Platform.OS === 'web' ? 14 : 22} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale: 1.08 }] }]} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.38)' }]} />
    </View>
  );
}

/* o painel da direita do cartão, no computador: a foto nítida, de cantos redondos */
const FOTO_TAM = { w: 1313, h: 1198 };
const FOTO_R = { x: 0.51, y: 0.47 };   // onde o R está na foto (fração da largura e da altura)

function PainelFoto({ largura, altura }: { largura: number; altura: number }) {
  /* cobre o painel e deixa o R no meio dele, sem sobrar borda */
  const escala = Math.max(largura / FOTO_TAM.w, altura / FOTO_TAM.h);
  const w = FOTO_TAM.w * escala, h = FOTO_TAM.h * escala;
  const left = Math.min(0, Math.max(largura - w, largura / 2 - FOTO_R.x * w));
  const top = Math.min(0, Math.max(altura - h, altura / 2 - FOTO_R.y * h));
  return (
    <View style={[st.painelFoto, { width: largura, height: altura }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={FOTO_TRILHA} style={{ position: 'absolute', width: w, height: h, left, top }} resizeMode="cover" accessibilityIgnoresInvertColors />
    </View>
  );
}

/* as fotos do tipo de corpo (pedido do dono em 2026-12-18), da mais magra à mais pesada; o roteiro só tem os ids
   (lib/rondinRoteiro.ts, pergunta "corpo"), porque o conferidor de textos roda no Node e não carrega imagens */
const FOTOS_CORPO: Record<string, number> = {
  magro: require('../../assets/corpo/magro.webp'), medio: require('../../assets/corpo/medio.webp'),
  grande: require('../../assets/corpo/grande.webp'), pesado: require('../../assets/corpo/pesado.webp'),
};

/* uma opção com foto: a foto em cima, o nome embaixo e a bolinha no canto */
function CartaoFoto({ opcao, foto, aoPressionar, largo }: { opcao: Opcao; foto: number; aoPressionar: () => void; largo: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={opcao.rotulo} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.cartaoFoto, largo && st.cartaoFotoLargo, hovered && st.pilulaSobre, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}
    >
      {/* as fotos vêm com o fundo transparente (recortadas pelo dono): o corpo fica direto sobre o cartão escuro */}
      <View style={st.fotoCorpo}><Image source={foto} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityIgnoresInvertColors /></View>
      <View style={st.rotuloFoto}>
        <T tam={13.5} peso="300" style={{ textAlign: 'center' }} linhas={2}>{opcao.rotulo}</T>
      </View>
    </Pressable>
  );
}

type Props = {
  modo: Modo; aoEntrar: AoEntrar;
  aoVoltar: () => void;                          // a seta, na primeira pergunta
  aoSocial?: (r: ResultadoSocial) => void;       // entrar com Google ou Apple (aparece junto dos campos de entrada)
  aoTrocarModo?: () => void;                     // de "entrar" para "criar conta", para quem ainda não tem conta
};

export function Rondin({ modo, aoEntrar, aoVoltar, aoSocial, aoTrocarModo }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /* no navegador, a coluna inteira (letras, orbe, opções, campos) escala com a janela: 1 = um celular de 390 px. Encolhe em
     tela estreita ou baixa, para caber. No computador ela cresce mais (até 1,4), e quem manda é a altura da janela: a coluna
     precisa de umas 640 unidades de altura para a pergunta mais comprida caber sem rolar. */
  const { largo } = useLayoutLargo();
  /* o cartão de vidro: no computador fica no meio da janela, com folga em volta; a foto ocupa a metade da direita dele e a
     escala conta só a parte das perguntas */
  const margem = largo ? Math.round(Math.min(56, Math.max(24, Math.min(width, height) * 0.05))) : 10;
  const larguraCartao = largo ? Math.min(1240, width - margem * 2) : width - margem * 2;
  const alturaCartao = largo ? Math.min(880, height - margem * 2) : height - margem * 2;
  const larguraFoto = largo ? Math.round(larguraCartao * 0.48) : 0;
  const larguraPerguntas = larguraCartao - larguraFoto - VIDRO_BORDA * 2;
  const k = Platform.OS !== 'web' ? 1
    : largo ? Math.min(1.2, Math.max(0.85, Math.min(larguraPerguntas / 470, alturaCartao / 720)))
      : Math.min(1.12, Math.max(0.78, Math.min(width / 390, height / 720)));

  const [resp, setResp] = useState<Respostas>({});
  const respRef = useRef<Respostas>({});
  /* a voz e a língua da conversa: começa pela língua do aparelho só para a primeira pergunta; depois vale a escolha da pessoa */
  const [sotaque, setSotaque] = useState<Sotaque>(sotaquePadrao());
  const sotaqueRef = useRef<Sotaque>(sotaque);
  const idioma = sotaque.idioma;
  const tx = TEXTOS[idioma];
  const ui = tx.ui;
  const passos = useMemo<Passo[]>(() => (modo === 'cadastro' ? passosCadastro(resp, idioma) : passosEntrar(idioma)), [modo, resp, idioma]);
  const [idAtual, setIdAtual] = useState('idioma');
  const [fase, setFase] = useState<'falando' | 'pergunta' | 'trabalhando'>('falando');
  const [fala, setFala] = useState('');
  const [chave, setChave] = useState(0);
  const [indiceVoz, setIndiceVoz] = useState(-1);
  const [duracaoMs, setDuracaoMs] = useState(0);
  const [completa, setCompleta] = useState(false);
  const [erro, setErro] = useState('');
  const [falhou, setFalhou] = useState(false);
  const prefixo = useRef<Fala | null>(null);
  const ctrl = useRef<{ id: number; voz: boolean; leg: boolean; depois: (() => void) | null; graca: number }>({ id: 0, voz: false, leg: false, depois: null, graca: 3500 });

  /* campos da pergunta atual */
  const [texto, setTexto] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  /* verificação em duas etapas: depois da senha certa, o servidor pede o código do aplicativo autenticador */
  const [pedeCodigo, setPedeCodigo] = useState(false);
  const [codigo2f, setCodigo2f] = useState('');
  const codigoRef = useRef<CampoRef>(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { acordarServidor(); }, []);   // o servidor pode estar dormindo: acorda já, para o nome (pergunta 2) não travar
  /* o servidor demorou (estava dormindo): passados 3 s, avisa que ele está acordando, para não parecer travado */
  const [demorando, setDemorando] = useState(false);
  useEffect(() => {
    if (!enviando) { setDemorando(false); return undefined; }
    const t = setTimeout(() => setDemorando(true), 3000);
    return () => clearTimeout(t);
  }, [enviando]);
  /* cadastro pelo Google: o token do provedor, guardado até a conta ser criada no fim da conversa */
  const tokenSocial = useRef<string | null>(null);
  const [recuperando, setRecuperando] = useState(false);   // a tela de esqueci a senha, no lugar da conversa
  const campoRef = useRef<CampoRef>(null), senhaRef = useRef<CampoRef>(null);
  const [teclas, setTeclas] = useState(0);            // cada tecla digitada solta uma onda no orbe
  const trechosRef = useRef<Parameters<typeof falar>[0]>([]);   // o áudio da última fala, para repetir ao tocar no orbe
  /* o centro do orbe na janela: as ondas do fundo nascem dele */
  const orbeRef = useRef<React.ComponentRef<typeof View>>(null);
  const [centro, setCentro] = useState<{ x: number; y: number } | null>(null);
  const medirOrbe = useCallback(() => {
    orbeRef.current?.measureInWindow((x, y, w, h) => {
      if (!(w > 0 && h > 0)) return;
      const nx = x + w / 2, ny = y + h / 2;
      setCentro((c) => (c && Math.abs(c.x - nx) < 1 && Math.abs(c.y - ny) < 1 ? c : { x: nx, y: ny }));
    });
  }, []);

  const passo = passos.find((p) => p.id === idAtual) ?? passos[0];
  const indice = passos.findIndex((p) => p.id === passo.id);

  /* troca de pergunta: a tela nova surge esmaecendo, em vez de um corte seco (pedido do dono, 2026-12-21). A antiga sai na
     hora e a nova aparece do preto, subindo um tiquinho; com "reduzir movimento" ligado, entra sem animação */
  const movimentoReduzido = useMovimentoDoAparelho();   // a troca suave entre as perguntas foi pedida pelo dono: fica
  const surgir = useRef(new Animated.Value(1)).current;
  const primeira = useRef(true);   // a primeira pergunta aparece na hora, sem esmaecer (nada de entrada, desde 2026-12-21)
  useEffect(() => {
    if (primeira.current || movimentoReduzido) { primeira.current = false; surgir.setValue(1); return undefined; }
    surgir.setValue(0);
    const anim = Animated.timing(surgir, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    anim.start();
    return () => anim.stop();
  }, [passo.id, movimentoReduzido, surgir]);

  /* ---------- falar: legenda e voz andam juntas; `depois` roda quando as duas terminam. As respostas não esperam por isso:
     ficam na tela desde o começo da fala (só somem enquanto o servidor trabalha) ---------- */
  const checar = useCallback((id: number) => {
    const c = ctrl.current;
    if (c.id !== id || !c.voz || !c.leg || !c.depois) return;
    const d = c.depois;
    c.depois = null;
    d();
  }, []);
  /* `graca`: quanto esperar pela voz depois que a legenda termina. Nas perguntas é pouco: as respostas já aparecem e a voz
     termina falando; nas outras falas (apresentação, amostra do sotaque) espera a voz acabar para não cortar. */
  const dizer = useCallback((partes: Fala[], depois: () => void, com: Sotaque = sotaqueRef.current, graca = 3500) => {
    /* a legenda mostra o texto inteiro; o áudio vai em trechos (as partes fixas são mp3 pronto, o nome e os números vêm do servidor) */
    const nome = primeiroNome(respRef.current, sotaqueRef.current.idioma);
    const itens = partes.map((p) => (typeof p === 'string' ? trechosDe(p, { nome }) : trechosDe(p.modelo, { nome, ...p.valores })));
    const t = itens.map((i) => i.exibir).join(' ');
    const trechos = itens.flatMap((i) => i.audio);
    trechosRef.current = trechos;
    const id = ctrl.current.id + 1;
    ctrl.current = { id, voz: false, leg: false, depois, graca };
    setFala(t); setChave(id); setIndiceVoz(-1); setDuracaoMs(0); setCompleta(false); setFase('falando');
    falar(trechos, com, () => { if (ctrl.current.id === id) { ctrl.current.voz = true; checar(id); } }, (i) => { if (ctrl.current.id === id) setIndiceVoz(i); }, (ms) => { if (ctrl.current.id === id) setDuracaoMs(ms); });
  }, [checar]);
  const aoCompletarLegenda = useCallback(() => {
    const id = ctrl.current.id;
    ctrl.current.leg = true;
    checar(id);
    /* a voz pode demorar mais que a legenda, mas não espera para sempre (ex.: a síntese travou) */
    setTimeout(() => { if (ctrl.current.id === id) { ctrl.current.voz = true; checar(id); } }, ctrl.current.graca);
  }, [checar]);
  const pular = () => { parar(); ctrl.current.voz = true; setCompleta(true); };
  /* no navegador, a primeira pergunta pode ficar muda (o som só é liberado depois de um toque na página): no primeiro toque,
     ela é falada de novo */
  const somBloqueado = useSomBloqueado();
  const estavaBloqueado = useRef(false);
  useEffect(() => {
    if (somBloqueado) { estavaBloqueado.current = true; return; }
    if (!estavaBloqueado.current) return;
    estavaBloqueado.current = false;
    if (trechosRef.current.length) falar(trechosRef.current, sotaqueRef.current, () => undefined);
  }, [somBloqueado]);
  /* tocar no orbe: enquanto ele fala, pula a fala; esperando a resposta, ele repete a pergunta em voz alta */
  const tocarNoOrbe = () => {
    if (acabouDeLiberarSom()) return;   // este toque só liberou o som (e a fala já recomeçou): não pula nem repete
    if (fase === 'falando' && !completa) pular();
    else if (trechosRef.current.length) falar(trechosRef.current, sotaqueRef.current, () => undefined);
  };

  const irPara = useCallback((id: string) => {
    setErro(''); setTexto(''); setMarcadas([]); setFalhou(false);
    setIdAtual(id);
  }, []);
  const avancar = useCallback(() => {
    const lang = sotaqueRef.current.idioma;
    const lista = modo === 'cadastro' ? passosCadastro(respRef.current, lang) : passosEntrar(lang);
    const i = lista.findIndex((p) => p.id === idAtualRef.current);
    if (i >= 0 && i + 1 < lista.length) irPara(lista[i + 1].id);
  }, [modo, irPara]);
  const idAtualRef = useRef(idAtual);
  idAtualRef.current = idAtual;

  /* ---------- ao chegar numa etapa: ele fala a pergunta (com o comentário da resposta anterior na frente) ---------- */
  useEffect(() => {
    const lang = sotaqueRef.current.idioma;
    const p = (modo === 'cadastro' ? passosCadastro(respRef.current, lang) : passosEntrar(lang)).find((x) => x.id === idAtual);
    if (!p) return;
    const partes: Fala[] = [...(prefixo.current ? [prefixo.current] : []), p.fala(respRef.current)];
    prefixo.current = null;
    dizer(partes, () => {
      if (p.tipo === 'fala') avancar();
      else if (p.tipo !== 'criar') setFase('pergunta');
    }, sotaqueRef.current, 500);
    if (p.tipo === 'criar') void criarConta();   // a conta começa a ser criada já, enquanto ele fala
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAtual]);
  useEffect(() => () => parar(), []);

  /* o orbe: ouve enquanto espera a resposta, fala enquanto fala, pensa enquanto o servidor responde */
  const estadoOrbe: EstadoOrbe = fase === 'falando' ? 'falando' : fase === 'pergunta' ? (enviando ? 'pensando' : 'ouvindo') : 'pensando';

  /* ---------- guardar uma resposta e seguir ---------- */
  const guardar = (id: string, valor: string | string[]) => {
    respRef.current = { ...respRef.current, [id]: valor };
    setResp(respRef.current);
  };
  const responder = (valor: string | string[], comentario?: Fala) => {
    guardar(passo.id, valor);
    if (comentario) prefixo.current = comentario;
    avancar();
  };

  /* a língua escolhida vale da próxima pergunta em diante: perguntas, opções, comentários e avisos */
  const escolherIdioma = (s: Sotaque) => {
    sotaqueRef.current = s;
    setSotaque(s);
    guardar('idioma', s.id);
    /* ele se apresenta na língua escolhida, já junto da primeira pergunta (sem uma fala à parte, que fazia esperar) */
    if (modo === 'cadastro') prefixo.current = TEXTOS[s.idioma].fala.apresentacao;
    avancar();
  };

  const escolher = (p: Extract<Passo, { tipo: 'opcoes' }>, o: Opcao) => {
    const barrado = p.barra?.(o.id);
    if (barrado) {   // ele explica e a pessoa escolhe de novo (as opções continuam na tela)
      dizer([barrado], () => setFase('pergunta'), sotaqueRef.current, 500);
      return;
    }
    responder(o.id, o.comentario);
  };

  const enviarCampo = async (p: Extract<Passo, { tipo: 'campo' }>) => {
    const valor = p.campo === 'senha' ? texto : texto.trim();
    const problema = p.validar(valor, respRef.current);
    /* resposta que não serve: ele avisa e o campo continua na tela, já com o cursor */
    const avisar = (aviso: string) => { setErro(aviso); dizer([aviso], () => setFase('pergunta'), sotaqueRef.current, 500); campoRef.current?.focus(); };
    if (problema) { avisar(problema); return; }
    /* o nome precisa ser único: pergunta ao servidor já aqui, antes de a pessoa responder todo o resto */
    if (modo === 'cadastro' && p.id === 'nome') {
      setEnviando(true);
      const livre = await nomeEstaLivre(valor);
      setEnviando(false);
      if (!livre) { avisar(falasDe(idioma).nomeJaTem); return; }
    }
    responder(valor, p.comentario?.(valor, respRef.current));
  };

  /* cadastro: e-mail e senha da mesma tela */
  const enviarCredenciais = () => {
    const avisar = (aviso: string) => { setErro(aviso); dizer([aviso], () => setFase('pergunta'), sotaqueRef.current, 500); };
    if (!emailValido(email)) { avisar(tx.erro.email); campoRef.current?.focus(); return; }
    if (!senhaAtende(senha)) { avisar(tx.erro.senha); senhaRef.current?.focus(); return; }
    tokenSocial.current = null;
    guardar('senha', senha);
    responder(email.trim());
  };

  /* cadastro pelo Google: quem já tem conta entra direto; quem é novo segue para os termos, e a conta é criada no fim com as
     respostas da conversa (nascimento, responsável, perfil), sem senha */
  const socialNoCadastro = (r: ResultadoSocial) => {
    if (!r.precisaCadastro) { aoEntrar(r.usuario); return; }
    tokenSocial.current = r.tokenSocial;
    setEmail(r.email);
    guardar('senha', '');
    responder(r.email);
  };

  /* marcar ou desmarcar uma opção numa pergunta de várias respostas */
  const alternar = (p: Extract<Passo, { tipo: 'multi' }>, o: Opcao) => setMarcadas((m) => {
    if (o.id === p.exclusiva) return m.includes(o.id) ? [] : [o.id];
    const sem = m.filter((x) => x !== p.exclusiva);
    const outras = p.opcoes.filter((x) => x.id !== p.todas && x.id !== p.exclusiva).map((x) => x.id);
    /* a opção "todas" (Corpo todo): marca todas as anteriores; tocar de novo desmarca tudo */
    if (p.todas && o.id === p.todas) return sem.includes(o.id) ? [] : [...outras, p.todas];
    const novo = sem.includes(o.id) ? sem.filter((x) => x !== o.id) : [...sem, o.id];
    if (!p.todas) return novo;
    /* e ela acompanha as outras: com todas marcadas ela também fica marcada; tirando uma, ela sai */
    const sem2 = novo.filter((x) => x !== p.todas);
    return outras.every((id) => sem2.includes(id)) ? [...sem2, p.todas] : sem2;
  });

  /* ---------- criar a conta com tudo o que foi respondido ---------- */
  const criarConta = async () => {
    const r = respRef.current;
    setFase('trabalhando'); setFalhou(false);
    try {
      const menor = typeof r.respNome === 'string';
      const responsavel = menor ? { nome: String(r.respNome), email: String(r.respEmail), autoriza: true } : null;
      const usuario = tokenSocial.current
        ? await concluirCadastroSocial({ tokenSocial: tokenSocial.current, nome: String(r.nome), nascimento: lerData(String(r.nascimento))!, marketing: false, responsavel })
        : await cadastrar({
          nome: String(r.nome), email: String(r.email), senha: String(r.senha), nascimento: lerData(String(r.nascimento))!,
          aceita: true, marketing: false, responsavel,
        });
      aoEntrar(usuario, montarPerfil(r, sotaqueRef.current.id));   // conta criada: entra no app na hora
    } catch (e) {
      const bruta = e instanceof Error ? e.message : 'Não foi possível criar a conta agora.';
      const lang = sotaqueRef.current.idioma, falas = falasDe(lang);
      if (/já existe uma conta com esse nome/i.test(bruta)) {   // por garantia: outra pessoa pegou o nome enquanto a conversa seguia
        prefixo.current = falas.nomeJaTem;
        irPara('nome');
      } else if (/e-mail já tem conta/i.test(bruta)) {
        prefixo.current = falas.emailJaTem;
        irPara('email');
      } else {
        const msg = traduzirErro(bruta, lang);
        setErro(msg); setFalhou(true);
        dizer([falas.falhaCriar, msg], () => setFase('pergunta'));
      }
    }
  };

  /* ---------- entrar numa conta que já existe ---------- */
  const fazerLogin = async () => {
    if (enviando) return;
    if (!emailValido(email)) { setErro(tx.erro.email); return; }
    if (senha.length < 6) { setErro(tx.erro.senhaLogin); return; }
    if (pedeCodigo && codigo2f.replace(/[\s-]/g, '').length < 6) { setErro(ui.codigo2fDica); codigoRef.current?.focus(); return; }
    setErro(''); setEnviando(true);
    try {
      const usuario = await entrar(email.trim(), senha, pedeCodigo ? codigo2f.trim() : undefined);
      aoEntrar(usuario);   // entra na hora, como no cadastro: esperar a saudação falada atrasava o app em vários segundos
    } catch (e) {
      if (e instanceof PrecisaCodigo) {
        /* a primeira vez só abre o campo do código; depois disso, o código estava errado */
        setErro(pedeCodigo ? ui.codigo2fErrado : ''); setEnviando(false);
        setPedeCodigo(true); setCodigo2f('');
        setTimeout(() => codigoRef.current?.focus(), 60);
        return;
      }
      const msg = traduzirErro(e instanceof Error ? e.message : 'Não foi possível entrar. Tente de novo.', idioma);
      setErro(msg); setEnviando(false);
      falar([msg], sotaqueRef.current, () => undefined);   // ele avisa em voz alta, sem esconder os campos
    }
  };

  /* ---------- voltar uma pergunta ---------- */
  const voltar = () => {
    parar();
    const anteriores = passos.slice(0, indice).filter((p) => p.tipo !== 'fala' && p.tipo !== 'criar');
    if (!anteriores.length) { aoVoltar(); return; }
    irPara(anteriores[anteriores.length - 1].id);
  };

  /* ---------- atalhos de teclado (navegador): 1 a 9 escolhem a opção; Enter continua nas perguntas de várias respostas ---------- */
  useEffect(() => {
    if (Platform.OS !== 'web' || fase === 'trabalhando') return undefined;
    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if ((alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
      /* a tecla do atalho não pode cair no campo da pergunta seguinte, que já nasce com o cursor (o "1" virava a primeira letra do nome) */
      const feito = () => e.preventDefault();
      if (passo.tipo === 'idioma' && n && n <= SOTAQUES.length) { feito(); escolherIdioma(SOTAQUES[n - 1]); }
      else if (passo.tipo === 'opcoes' && n && n <= passo.opcoes.length) { feito(); escolher(passo, passo.opcoes[n - 1]); }
      else if (passo.tipo === 'multi' && n && n <= passo.opcoes.length) { feito(); alternar(passo, passo.opcoes[n - 1]); }
      else if (passo.tipo === 'multi' && e.key === 'Enter' && marcadas.length) { feito(); responder(marcadas); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  });

  /* ---------- tamanhos ---------- */
  const respondendo = fase !== 'trabalhando';   // as respostas ficam na tela desde o começo da fala
  const campoAberto = respondendo && (passo.tipo === 'campo' || passo.tipo === 'entrar' || passo.tipo === 'credenciais');
  const opcoesAbertas = respondendo && (passo.tipo === 'idioma' || passo.tipo === 'opcoes' || passo.tipo === 'multi');   // sobra pouca altura: o orbe encolhe para as opções caberem
  /* com o zoom, a janela "cabe" menos unidades: as contas usam a janela já dividida por k. O tamanho já inclui a moldura do orbe. */
  /* o RONDIN fica bem pequeno, em cima da pergunta (desde 2026-12-18; antes era grande, no meio da tela) */
  const orbe = largo ? 92 : 84;
  void campoAberto; void opcoesAbertas;
  useEffect(() => { const id = setTimeout(medirOrbe, 60); return () => clearTimeout(id); }, [medirOrbe, width, height, orbe, modo, fase]);
  /* a etapa em que a conversa está, contando só as perguntas */
  const perguntas = passos.filter((p) => p.tipo !== 'fala' && p.tipo !== 'criar');
  const etapa = Math.max(1, passos.slice(0, indice + 1).filter((p) => p.tipo !== 'fala' && p.tipo !== 'criar').length);

  if (recuperando) {
    return <RecuperarSenha idioma={idioma} emailInicial={email} aoVoltar={() => setRecuperando(false)} aoConcluir={(e) => { setEmail(e); setSenha(''); setErro(''); setRecuperando(false); }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', paddingTop: largo ? 0 : insets.top, paddingBottom: largo ? 0 : insets.bottom }}>
      {/* o fundo: a foto da trilha, desfocada */}
      <FundoTrilha />
      {/* o cartão de vidro escuro: as perguntas à esquerda e, no computador, a foto à direita */}
      <View style={[st.cartao, largo ? st.cartaoLargo : st.cartaoEstreito, { width: larguraCartao, height: largo ? alturaCartao : undefined, flex: largo ? undefined : 1 }]}>
      <View style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: largo ? 26 : 14, paddingBottom: 18, paddingHorizontal: largo ? 40 : 16 }}
        >
          <View style={[st.coluna, largo ? st.colunaLarga : null, k !== 1 ? ({ zoom: k } as object) : null]}>
            {/* a linha do alto: voltar, a barra de progresso e "3 de 17" (no entrar, só o voltar) */}
            <View style={st.topo}>
              <Pressable
                accessibilityRole="button" accessibilityLabel={indice <= 0 ? ui.voltarInicio : ui.voltarPergunta} onPress={voltar} hitSlop={6}
                style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [st.voltar, (hovered || pressed) && { backgroundColor: 'rgba(255,255,255,0.14)' }]}
              >
                <Icone nome="voltar" tamanho={20} cor="#ffffff" />
              </Pressable>
              {modo === 'cadastro' ? (
                <>
                  <View
                    accessible accessibilityRole="progressbar" accessibilityLabel={`${etapa} ${ui.de} ${perguntas.length}`}
                    accessibilityValue={{ min: 0, max: perguntas.length, now: etapa }} style={st.trilho}
                  >
                    <View style={[st.trilhoCheio, { width: `${Math.round((etapa / Math.max(1, perguntas.length)) * 100)}%` }]} />
                  </View>
                  <View style={st.contador} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    <T tam={12.5} peso="400" cor={cores.texto}>{etapa}</T>
                    <T tam={12.5} peso="200" cor={cores.texto3}>{ui.de} {perguntas.length}</T>
                  </View>
                </>
              ) : <View style={{ flex: 1 }} />}
            </View>

            {/* o miolo: no computador fica no meio da altura, como no onboarding de referência; no celular, logo abaixo do alto */}
            <Animated.View style={[largo ? st.miolo : null, { opacity: surgir, transform: [{ translateY: surgir.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
            {/* o RONDIN bem pequeno, no meio, em cima da pergunta (pedido do dono); enquanto ele fala, o "Pular" fica à direita */}
            <View style={st.linhaOrbe}>
              <View ref={orbeRef} collapsable={false} onLayout={medirOrbe}>
                <Orbe
                  hud tamanho={orbe} estado={estadoOrbe} pulso={teclas} aoPressionar={tocarNoOrbe}
                  rotulo={fase === 'falando' && !completa ? ui.orbePular : ui.orbeRepetir}
                />
              </View>
              {fase === 'falando' && !completa ? (
                <Pressable
                  accessibilityRole="button" accessibilityLabel={ui.pular} onPress={pular} hitSlop={8}
                  style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [st.pularCanto, (hovered || pressed) && { backgroundColor: 'rgba(255,255,255,0.16)' }]}
                >
                  <T tam={13} peso="400" cor="#ffffff">{ui.pularCurto}</T>
                  <Icone nome="setaDireita" tamanho={15} cor="#ffffff" />
                </Pressable>
              ) : null}
            </View>

            <Legenda largo={largo} texto={fala} chave={chave} taxa={sotaque.taxa} duracaoMs={duracaoMs} indiceVoz={indiceVoz} completa={completa} aoCompletar={aoCompletarLegenda} />

            {/* as respostas: aparecem junto com a pergunta, sem esperar a fala acabar */}
            {respondendo ? (
              <View style={{ marginTop: 24, width: '100%' }}>
                {passo.tipo === 'idioma' ? (
                  <View style={st.grade}>
                    {SOTAQUES.map((s, i) => (
                      <Pressable
                        key={s.id} accessibilityRole="button" accessibilityLabel={`${s.nome}, ${s.nota}`} onPress={() => escolherIdioma(s)}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.cartaoIdioma, hovered && st.pilulaSobre, pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] }]}
                      >
                        <View style={st.tecla}><T tam={12} peso="400" cor={cores.texto2}>{i + 1}</T></View>
                        <View style={{ flex: 1 }}>
                          <T tam={15} peso="300">{s.nome}</T>
                          <T tam={11.5} cor={cores.texto3} style={{ marginTop: 1 }}>{s.nota}</T>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {passo.tipo === 'opcoes' && passo.id === 'corpo' ? (
                  <View style={st.gradeFotos}>
                    {passo.opcoes.map((o) => <CartaoFoto key={o.id} opcao={o} foto={FOTOS_CORPO[o.id]} largo={largo} aoPressionar={() => escolher(passo, o)} />)}
                  </View>
                ) : null}

                {passo.tipo === 'opcoes' && passo.id !== 'corpo' ? (
                  <View style={st.opcoes}>
                    {passo.opcoes.map((o, i) => <Pilula key={o.id} opcao={o} tecla={i < 9 ? i + 1 : undefined} aoPressionar={() => escolher(passo, o)} />)}
                    {passo.links ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, width: '100%', justifyContent: 'center', marginTop: 4 }}>
                        {[[ui.termos, '/termos'], [ui.privacidade, '/privacidade']].map(([t, c]) => (
                          <Pressable key={c} accessibilityRole="link" accessibilityLabel={`${t}, ${ui.abreNoNavegador}`} onPress={() => Linking.openURL(`${SITE}${c}`)} style={{ paddingVertical: 8 }}>
                            <T tam={13} cor={cores.destaque2} style={{ textDecorationLine: 'underline' }}>{t}</T>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {passo.tipo === 'multi' ? (
                  <View>
                    <View style={st.opcoes}>
                      {passo.opcoes.map((o, i) => (
                        <Pilula key={o.id} multi opcao={o} marcada={marcadas.includes(o.id)} tecla={i < 9 ? i + 1 : undefined} aoPressionar={() => alternar(passo, o)} />
                      ))}
                    </View>
                    <View style={{ marginTop: 18 }}>
                      <Botao orbita pequeno titulo={ui.continuar} desabilitado={marcadas.length === 0} aoPressionar={() => responder(marcadas)} />
                    </View>
                  </View>
                ) : null}

                {passo.tipo === 'campo' ? (
                  <View style={st.formulario}>
                    <CampoFlutuante
                      key={passo.id} ref={campoRef} rotulo={passo.rotulo} accessibilityLabel={passo.rotulo} value={texto} autoFocus={Platform.OS === 'web'}
                      onChangeText={(v) => { setErro(''); setTeclas((n) => n + 1); setTexto(passo.campo === 'data' ? mascararData(v) : v); }}
                      erro={erro}
                      icone={passo.campo === 'email' ? 'email' : passo.campo === 'senha' ? 'cadeado' : passo.campo === 'data' ? 'calendario' : passo.campo === 'texto' ? 'perfil' : 'evolucao'}
                      secureTextEntry={passo.campo === 'senha' && !verSenha}
                      keyboardType={passo.campo === 'email' ? 'email-address' : passo.campo === 'numero' ? 'decimal-pad' : passo.campo === 'data' ? 'number-pad' : 'default'}
                      autoCapitalize={passo.campo === 'texto' ? 'words' : 'none'} autoCorrect={false}
                      autoComplete={passo.campo === 'email' ? 'email' : passo.campo === 'senha' ? 'new-password' : passo.campo === 'data' ? 'birthdate-full' : passo.id === 'nome' ? 'name' : 'off'}
                      maxLength={passo.campo === 'data' ? 10 : passo.campo === 'numero' ? 6 : 128}
                      returnKeyType="go" onSubmitEditing={() => enviarCampo(passo)}
                      direita={passo.campo === 'senha' ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={verSenha ? ui.esconderSenha : ui.verSenha} hitSlop={6} onPress={() => setVerSenha((v) => !v)} style={st.olho}>
                          <Icone nome={verSenha ? 'olhoFechado' : 'olho'} tamanho={20} cor={verSenha ? cores.destaque2 : cores.texto3} />
                        </Pressable>
                      ) : passo.sufixo ? <T tam={14} cor={cores.texto2} style={{ paddingRight: 16 }}>{passo.sufixo}</T> : undefined}
                    />
                    <Botao orbita pequeno titulo={ui.continuar} icone="setaDireita" aoPressionar={() => enviarCampo(passo)} />
                  </View>
                ) : null}

                {passo.tipo === 'credenciais' ? (
                  <View style={st.formulario}>
                    {/* o Google (e a Apple, quando configurada) em cima, e os campos logo abaixo, na mesma tela */}
                    {aoSocial && temLoginSocial ? (
                      <>
                        <BotoesSociais aoResultado={socialNoCadastro} textos={{ apple: ui.comApple, google: ui.comGoogle, email: ui.comEmail, locale: idioma === 'pt' ? 'pt-BR' : idioma === 'es' ? 'es' : 'en' }} />
                        <View style={st.ou}><View style={st.ouLinha} /><T tam={12.5} cor={cores.texto3}>{ui.ou}</T><View style={st.ouLinha} /></View>
                      </>
                    ) : null}
                    <CampoFlutuante
                      ref={campoRef} rotulo={ui.email} icone="email" value={email} onChangeText={(v) => { setEmail(v); setErro(''); setTeclas((n) => n + 1); }} autoFocus={Platform.OS === 'web' && !(aoSocial && temLoginSocial)}
                      valido={emailValido(email)} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
                      returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => senhaRef.current?.focus()}
                    />
                    <CampoFlutuante
                      ref={senhaRef} rotulo={ui.senha} icone="cadeado" value={senha} onChangeText={(v) => { setSenha(v); setErro(''); setTeclas((n) => n + 1); }} secureTextEntry={!verSenha}
                      autoCapitalize="none" autoCorrect={false} autoComplete={"new-password"} textContentType={"newPassword"} returnKeyType="go" onSubmitEditing={enviarCredenciais}
                      direita={
                        <Pressable accessibilityRole="button" accessibilityLabel={verSenha ? ui.esconderSenha : ui.verSenha} hitSlop={6} onPress={() => setVerSenha((v) => !v)} style={st.olho}>
                          <Icone nome={verSenha ? 'olhoFechado' : 'olho'} tamanho={20} cor={verSenha ? cores.destaque2 : cores.texto3} />
                        </Pressable>
                      }
                    />
                    {/* os requisitos da senha e a barrinha da segurança em % (pedido do dono, 2026-11-30) */}
                    <ForcaSenha senha={senha} idioma={idioma} />
                    {erro ? (
                      <View style={st.banner} accessibilityLiveRegion="polite" accessibilityRole="alert">
                        <Icone nome="alerta" tamanho={18} cor={cores.erro} />
                        <T tam={13.5} cor={cores.erro} style={{ flex: 1, lineHeight: 19 }}>{erro}</T>
                      </View>
                    ) : null}
                    <Botao orbita pequeno carregando={enviando} titulo={ui.continuar} icone="setaDireita" aoPressionar={enviarCredenciais} />
                  </View>
                ) : null}

                {passo.tipo === 'entrar' ? (
                  <View style={st.formulario}>
                    {/* o Google (e a Apple, quando configurada) em cima, e os campos logo abaixo, na mesma tela */}
                    {aoSocial && temLoginSocial ? (
                      <>
                        <BotoesSociais aoResultado={aoSocial} textos={{ apple: ui.comApple, google: ui.comGoogle, email: ui.comEmail, locale: idioma === 'pt' ? 'pt-BR' : idioma === 'es' ? 'es' : 'en' }} />
                        <View style={st.ou}><View style={st.ouLinha} /><T tam={12.5} cor={cores.texto3}>{ui.ou}</T><View style={st.ouLinha} /></View>
                      </>
                    ) : null}
                    <CampoFlutuante
                      ref={campoRef} rotulo={ui.email} icone="email" value={email} onChangeText={(v) => { setEmail(v); setPedeCodigo(false); setErro(''); setTeclas((n) => n + 1); }} autoFocus={Platform.OS === 'web' && !(aoSocial && temLoginSocial)}
                      valido={emailValido(email)} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
                      returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => senhaRef.current?.focus()}
                    />
                    <CampoFlutuante
                      ref={senhaRef} rotulo={ui.senha} icone="cadeado" value={senha} onChangeText={(v) => { setSenha(v); setErro(''); setTeclas((n) => n + 1); }} secureTextEntry={!verSenha}
                      autoCapitalize="none" autoCorrect={false} autoComplete={"current-password"} textContentType={"password"} returnKeyType="go" onSubmitEditing={fazerLogin}
                      direita={
                        <Pressable accessibilityRole="button" accessibilityLabel={verSenha ? ui.esconderSenha : ui.verSenha} hitSlop={6} onPress={() => setVerSenha((v) => !v)} style={st.olho}>
                          <Icone nome={verSenha ? 'olhoFechado' : 'olho'} tamanho={20} cor={verSenha ? cores.destaque2 : cores.texto3} />
                        </Pressable>
                      }
                    />
                    {pedeCodigo ? (
                      <>
                        <T tam={13} cor={cores.texto2} style={{ lineHeight: 18 }}>{ui.codigo2fDica}</T>
                        <CampoFlutuante
                          ref={codigoRef} rotulo={ui.codigo2f} icone="verificado" value={codigo2f}
                          onChangeText={(v) => { setCodigo2f(v.slice(0, 12)); setErro(''); }}
                          autoCapitalize="none" autoCorrect={false} autoComplete="one-time-code" textContentType="oneTimeCode"
                          keyboardType={Platform.OS === 'web' ? 'default' : 'number-pad'} returnKeyType="go" onSubmitEditing={fazerLogin}
                        />
                      </>
                    ) : null}
                    {erro ? (
                      <View style={st.banner} accessibilityLiveRegion="polite" accessibilityRole="alert">
                        <Icone nome="alerta" tamanho={18} cor={cores.erro} />
                        <T tam={13.5} cor={cores.erro} style={{ flex: 1, lineHeight: 19 }}>{erro}</T>
                      </View>
                    ) : null}
                    {/* "Esqueci a senha" discreto, logo abaixo da senha, à direita */}
                    <Pressable accessibilityRole="button" onPress={() => { parar(); setRecuperando(true); }} hitSlop={8} style={st.esqueci}>
                      <T tam={13} cor={cores.texto2}>{ui.esqueci}</T>
                    </Pressable>
                    <Botao orbita pequeno carregando={enviando} titulo={enviando ? ui.entrando : ui.entrar} aoPressionar={fazerLogin} />
                    {demorando ? <T tam={12.5} cor={cores.texto3} centro>{ui.acordando}</T> : null}
                    {aoTrocarModo ? (
                      /* uma linha só: a pergunta apagada e a ação em destaque */
                      <Pressable accessibilityRole="button" accessibilityLabel={`${ui.semContaPergunta} ${ui.criarContaLink}`} onPress={() => { parar(); aoTrocarModo(); }} style={st.rodapeConta}>
                        <T tam={14} cor={cores.texto2}>{ui.semContaPergunta} </T>
                        <T tam={14} peso="500" cor={cores.destaque2}>{ui.criarContaLink}</T>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {passo.tipo === 'criar' && falhou ? (
                  <View style={{ gap: 12 }}>
                    {erro ? <T tam={13.5} cor={cores.erro} centro style={{ lineHeight: 19 }}>{erro}</T> : null}
                    <Botao orbita pequeno titulo={ui.tentar} aoPressionar={() => void criarConta()} />
                  </View>
                ) : null}
              </View>
            ) : null}
            </Animated.View>

            {/* no pé, o aviso de que as respostas ficam protegidas (no cadastro) */}
            {modo === 'cadastro' ? (
              <View style={st.protegidas}>
                <Icone nome="cadeado" tamanho={13} cor={cores.texto3} />
                <T tam={12} peso="200" cor={cores.texto3} style={{ flexShrink: 1 }}>{ui.protegidas}</T>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </View>
      {largo ? <PainelFoto largura={larguraFoto} altura={alturaCartao - VIDRO_BORDA * 2 - 2} /> : null}
      </View>
    </View>
  );
}

/* a espessura da borda de vidro do cartão, em volta das perguntas e da foto */
const VIDRO_BORDA = 12;

const st = estilos(() => StyleSheet.create({
  coluna: { width: '100%', maxWidth: 440, alignSelf: 'center', flexGrow: 1 },
  colunaLarga: { maxWidth: 500 },
  /* o cartão de vidro escuro (2026-12-21): a borda de vidro em volta, o miolo escuro e a foto nítida à direita */
  cartao: {
    flexDirection: 'row', overflow: 'hidden', padding: VIDRO_BORDA,
    backgroundColor: 'rgba(12,16,13,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(28px) saturate(140%)', WebkitBackdropFilter: 'blur(28px) saturate(140%)', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.08)' } as object) : null),
  },
  cartaoLargo: { borderRadius: 40 },
  cartaoEstreito: { borderRadius: 28, marginVertical: 10 },
  painelFoto: { overflow: 'hidden', borderRadius: 30, backgroundColor: '#0b1a0f' },
  /* a linha do alto: voltar, a barra de progresso e "3 de 17" */
  topo: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 44 },
  voltar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)' },
  trilho: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.1)' },
  trilhoCheio: { height: '100%', borderRadius: 2, backgroundColor: '#22c55e' },   // o verde do RONDIN
  contador: { flexDirection: 'row', alignItems: 'baseline', gap: 4, minWidth: 44, justifyContent: 'flex-end' },
  /* o RONDIN pequeno, à esquerda, e o "Pular" à direita enquanto ele fala */
  linhaOrbe: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 26 },
  pularCanto: {
    position: 'absolute', right: 0, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingLeft: 14, paddingRight: 10,
    borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.08)',
  },
  legenda: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 16, minHeight: 88, paddingHorizontal: 4 },
  legendaEsquerda: { justifyContent: 'flex-start', paddingHorizontal: 0, marginTop: 18, minHeight: 64 },
  /* o aviso no pé: as respostas ficam protegidas */
  protegidas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 'auto', paddingTop: 28 },
  miolo: { flexGrow: 1, justifyContent: 'center', paddingBottom: 24 },
  /* as respostas: numa coluna mais estreita e mais compactas (pedido do dono, 2026-11-17) */
  /* as respostas: cartões da largura da coluna, um embaixo do outro (desde 2026-12-18; antes, pílulas soltas no meio) */
  opcoes: { gap: 8, width: '100%' },
  pilula: {
    minHeight: 58, paddingVertical: 9, paddingLeft: 10, paddingRight: 14, borderRadius: 16, borderWidth: 1, borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.055)', flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%',
  },
  pilulaSobre: { ...CINZA_SOBRE },   // o cursor em cima: só o cinza, sem brilho (pedido do dono, 2026-11-16)
  pilulaMarcada: { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.22)' },
  tecla: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  teclaMarcada: { backgroundColor: 'rgba(255,255,255,0.14)' },
  marca: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  marcaQuadrada: { borderRadius: 6 },
  marcaFeita: { backgroundColor: '#ffffff', borderColor: '#ffffff' },
  /* o tipo de corpo: as fotos em grade, duas por linha no celular e quatro lado a lado no computador */
  gradeFotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%' },
  cartaoFoto: { flexBasis: '47%', flexGrow: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.055)' },
  cartaoFotoLargo: { flexBasis: '22%' },
  fotoCorpo: { width: '100%', aspectRatio: 2 / 3, paddingTop: 10, paddingHorizontal: 6 },
  rotuloFoto: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingTop: 4, paddingBottom: 12, minHeight: 40 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%' },
  cartaoIdioma: {
    flexGrow: 1, flexBasis: '100%', minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 14,
    borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.055)',
  },
  /* computador: as três línguas lado a lado e do MESMO tamanho (antes a terceira caía para outra linha e esticava, 2026-11-26);
     no celular, uma embaixo da outra */
  cartaoIdiomaLargo: { flexBasis: 0, flexGrow: 1, minWidth: 0 },
  olho: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  /* os campos de digitar: mais estreitos que o texto da fala, no meio (pedido do dono, 2026-11-16) */
  /* da largura da coluna, como os cartões de resposta: as bordas batem com a pergunta e com a barra do alto (2026-12-21) */
  formulario: { gap: 10, width: '100%' },
  esqueci: { alignSelf: 'flex-end', marginTop: -4, paddingVertical: 2 },
  ou: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 2 },
  ouLinha: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  rodapeConta: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', marginTop: 10, paddingVertical: 8 },
  banner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12,
    borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,107,129,0.35)', backgroundColor: 'rgba(255,107,129,0.08)',
  },
}));
