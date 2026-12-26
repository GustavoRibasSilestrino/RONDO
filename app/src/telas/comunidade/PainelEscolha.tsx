/* O painel de escolher (2026-12-26, pedido do dono, inspirado no "Choose a court" de um app de reservar quadras): um título com uma
   legenda ao lado, a grade de blocos de vidro (o primeiro alto, os outros ao lado dele e, depois, de três em três), o bloco escolhido
   com a borda verde e o "ok" no canto e, no pé, o resumo da escolha com o botão grande e uma frase miúda.
   Usado na aba Clubes: para escolher um clube e, quando não há nenhum, o tipo do primeiro clube. */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { cores, estilos } from '../../tema';

export type Bloco = {
  chave: string;
  nome: string;
  rotulo?: string;            // a palavra pequena: "Seu clube", "Privado", "12 membros"
  icone: NomeIcone;
  foto?: string | null;       // com foto, ela aparece escurecida no fundo do bloco
  seu?: boolean;              // o ponto verde da legenda
  escolhido?: boolean;
  tracejado?: boolean;        // o bloco de criar
  aoPressionar: () => void;
};

const VAO = 8;
const ALTURA = 96;
const FOLGA = 9, BORDA = 1.5, BEIRA = 2 * (FOLGA + BORDA);

export function PainelEscolha({ icone, titulo, legenda, blocos, resumo, botao, nota, depois }: {
  icone: NomeIcone; titulo: string; legenda?: React.ReactNode; blocos: Bloco[];
  resumo: { cima: string; baixo: string }; botao: React.ReactNode; nota?: string; depois?: React.ReactNode;
}) {
  return (
    <View style={st.painel}>
      <View style={st.topo}>
        <Icone nome={icone} tamanho={19} cor={cores.texto} />
        <T tam={16.5} peso="500" linhas={1} style={{ flex: 1, letterSpacing: -0.2 }}>{titulo}</T>
        {legenda}
      </View>
      <Grade blocos={blocos} />
      {depois}
      <View style={st.pe}>
        <View style={{ flex: 1, minWidth: 0 }} accessibilityLiveRegion="polite">
          <T tam={12.5} cor={cores.texto2} linhas={1}>{resumo.cima}</T>
          <T tam={20} peso="400" linhas={1} style={{ letterSpacing: -0.3 }}>{resumo.baixo}</T>
        </View>
        {botao}
      </View>
      {nota ? <T tam={12} cor={cores.texto3} centro style={{ marginTop: 14, lineHeight: 17, paddingHorizontal: 6 }}>{nota}</T> : null}
    </View>
  );
}

/* a legenda: um ponto colorido e a palavra */
export function Legenda({ itens }: { itens: { cor: string; texto: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {itens.map((i) => (
        <View key={i.texto} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i.cor }} />
          <T tam={12} cor={cores.texto2}>{i.texto}</T>
        </View>
      ))}
    </View>
  );
}

function Grade({ blocos }: { blocos: Bloco[] }) {
  /* até três: uma linha só. Mais: o primeiro alto, quatro ao lado dele (dois a dois) e o resto de três em três */
  if (blocos.length <= 3) return <View style={[st.linha, { height: 124 }]}>{blocos.map((b) => <UmBloco key={b.chave} b={b} />)}</View>;
  const lado = blocos.slice(1, 5);
  const resto = blocos.slice(5);
  const linhas: Bloco[][] = [];
  for (let i = 0; i < resto.length; i += 3) linhas.push(resto.slice(i, i + 3));
  return (
    <View style={{ gap: VAO }}>
      <View style={[st.linha, { height: ALTURA * 2 + VAO }]}>
        <UmBloco b={blocos[0]} />
        {/* o dobro do bloco alto, mais o vão entre os dois de dentro (e a folga e a borda deles, que contam na largura de partida):
            as três colunas ficam iguais às das linhas de baixo */}
        <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: VAO + 2 * BEIRA, minWidth: 0, gap: VAO }}>
          <View style={[st.linha, { flex: 1 }]}>{lado.slice(0, 2).map((b) => <UmBloco key={b.chave} b={b} />)}</View>
          <View style={[st.linha, { flex: 1 }]}>{lado.slice(2).map((b) => <UmBloco key={b.chave} b={b} />)}</View>
        </View>
      </View>
      {linhas.map((l) => (
        <View key={l[0].chave} style={[st.linha, { height: ALTURA }]}>
          {l.map((b) => <UmBloco key={b.chave} b={b} />)}
          {/* a última linha mantém a largura dos blocos de cima */}
          {Array.from({ length: 3 - l.length }, (_, k) => <View key={k} style={{ flex: 1, paddingHorizontal: FOLGA + BORDA }} />)}
        </View>
      ))}
    </View>
  );
}

function UmBloco({ b }: { b: Bloco }) {
  const claro = !!b.foto;   // sobre a foto, tudo em branco
  const cor = claro ? '#ffffff' : cores.texto;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={[b.nome, b.rotulo].filter(Boolean).join(', ')} accessibilityState={{ selected: !!b.escolhido }} onPress={b.aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.bloco, b.tracejado && st.tracejado, (hovered && !b.escolhido) && { borderColor: cores.linha2 }, b.escolhido && st.escolhido, pressed && { opacity: 0.8 }]}
    >
      {b.foto ? (
        <View style={st.fotoCaixa}>
          <Image source={{ uri: b.foto }} resizeMode="cover" accessibilityIgnoresInvertColors style={st.foto} />
          <LinearGradient colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0.56)', 'rgba(0,0,0,0.84)']} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      <View style={st.blocoTopo}>
        <Icone nome={b.icone} tamanho={17} cor={claro ? '#ffffff' : cores.texto2} />
        {b.escolhido ? <View style={st.ok}><Icone nome="ok" tamanho={13} cor="#ffffff" espessura={2.6} /></View> : null}
      </View>
      <View>
        {b.rotulo ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {b.seu ? <View style={st.ponto} /> : null}
            <T tam={11} cor={claro ? 'rgba(255,255,255,0.86)' : cores.texto2} linhas={1} style={{ flexShrink: 1 }}>{b.rotulo}</T>
          </View>
        ) : null}
        <T tam={13} peso="500" cor={cor} linhas={2} style={{ lineHeight: 17, letterSpacing: -0.2 }}>{b.nome}</T>
      </View>
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  painel: { marginTop: 14, padding: 14, borderRadius: 32, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14, paddingHorizontal: 2 },
  linha: { flexDirection: 'row', gap: VAO },
  bloco: {
    flex: 1, minWidth: 0, justifyContent: 'space-between', padding: FOLGA, borderRadius: 20, overflow: 'hidden', borderWidth: BORDA, borderColor: 'transparent',
    backgroundColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.09)' : 'rgba(35,35,35,0.065)',
  },
  tracejado: { borderStyle: 'dashed', borderColor: cores.linha2, backgroundColor: 'transparent' },
  escolhido: { borderColor: '#22c55e' },
  blocoTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 20 },
  ok: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.acao },
  ponto: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22c55e' },
  fotoCaixa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  foto: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  pe: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
}));
