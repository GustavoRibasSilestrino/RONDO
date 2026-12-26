/* O clube em destaque (2026-12-26, pedido do dono, inspirado num app de reservar quadras e nas cores do RONDO): a foto ocupa o alto
   da tela de ponta a ponta, com a linha dos botões de vidro e da sua foto por cima (TopoAba), o nome grande, a etiqueta verde e, no
   pé da foto, as pílulas de vidro. Logo abaixo, o cartão com os rostos de quem está dentro e, ao lado, duas pílulas de ação.
   Usado na aba Clubes (Grupos.tsx) e na página de um clube (GrupoTela.tsx).
   Clube sem foto de capa: a paisagem do vale, tingida com a cor que o dono dele escolheu (lib/grupos.ts). */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Pessoa } from '../../api/social';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { fmt } from '../../lib/datas';
import { CORES_GRUPO } from '../../lib/grupos';
import { useLayoutLargo } from '../../lib/largura';
import { cores, estilos, VERDE } from '../../tema';
import { Avatar } from './Avatar';

type Toque = { pressed: boolean; hovered?: boolean };
const PAISAGEM = require('../../../assets/cenas/hero-rocha.webp');

export type PilulaVidro = { icone: NomeIcone; texto: string; rotulo?: string; aoPressionar?: () => void };

export function HeroClube({ foto, cor, titulo, etiqueta, pilulas, topo, altura = 360 }: {
  foto?: string | null; cor: number; titulo: string; etiqueta?: { icone: NomeIcone; texto: string } | null;
  pilulas?: PilulaVidro[]; topo: React.ReactNode; altura?: number;
}) {
  const insets = useSafeAreaInsets();
  const { largo } = useLayoutLargo();   // no computador é um cartão da coluna; no celular, encosta no alto e nos lados
  const tom = CORES_GRUPO[cor % CORES_GRUPO.length];
  return (
    <View style={[st.hero, largo ? { height: altura, borderRadius: 32 } : { height: altura + insets.top, marginTop: -(insets.top + 10), marginHorizontal: -20, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 }, { backgroundColor: tom[1] }]}>
      <Image source={foto ? { uri: foto } : PAISAGEM} resizeMode="cover" accessibilityIgnoresInvertColors style={st.cheia} />
      {foto ? null : <LinearGradient pointerEvents="none" colors={[`${tom[0]}59`, `${tom[1]}8c`]} style={StyleSheet.absoluteFill} />}
      {/* escurece onde há texto: branco legível até sobre uma foto clara */}
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.58)', 'rgba(0,0,0,0.46)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.66)']} locations={[0, 0.42, 0.68, 1]} style={StyleSheet.absoluteFill} />
      <View style={[st.miolo, { paddingTop: largo ? 18 : insets.top + 10 }]}>
        {topo}
        <View style={st.titulo}>
          <T tam={36} peso="300" cor="#ffffff" linhas={3} style={{ lineHeight: 41, letterSpacing: -0.9 }}>{titulo}</T>
          {etiqueta ? (
            <View style={st.etiqueta}>
              <Icone nome={etiqueta.icone} tamanho={14} cor="#ffffff" />
              <T tam={13} peso="500" cor="#ffffff" linhas={1}>{etiqueta.texto}</T>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1 }} />
        <View style={st.pilulas}>
          {(pilulas ?? []).map((p) => {
            const miolo = <><Icone nome={p.icone} tamanho={15} cor="#ffffff" /><T tam={13} peso="400" cor="#ffffff" linhas={1}>{p.texto}</T></>;
            return p.aoPressionar ? (
              <Pressable key={p.texto} accessibilityRole="button" accessibilityLabel={p.rotulo ?? p.texto} onPress={p.aoPressionar} hitSlop={5}
                style={({ pressed, hovered }: Toque) => [st.pilula, (pressed || hovered) && { backgroundColor: 'rgba(0,0,0,0.5)' }]}>{miolo}</Pressable>
            ) : <View key={p.texto} style={st.pilula}>{miolo}</View>;
          })}
        </View>
      </View>
    </View>
  );
}

/* quem está dentro (até quatro rostos, dois a dois) e, ao lado, as duas ações em pílula */
export function LinhaMembros({ pessoas, total, sub, acoes }: { pessoas: Pessoa[]; total: number; sub: string; acoes: React.ReactNode }) {
  const mostra = pessoas.slice(0, 4);
  return (
    <View style={st.linhaMembros}>
      <View style={st.membros}>
        {mostra.length ? (
          <View style={[st.rostos, mostra.length === 1 && { width: 38 }]} accessibilityElementsHidden importantForAccessibility="no">
            {mostra.map((m, i) => (
              <View key={m.id} style={[st.rosto, i % 2 === 1 && { marginLeft: -6 }, i >= 2 && { marginTop: -6 }]}>
                <Avatar nome={m.nome} voce={m.voce} tamanho={32} foto={m.foto ?? undefined} />
              </View>
            ))}
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T tam={14.5} peso="500" linhas={1}>{fmt(total)} {total === 1 ? 'membro' : 'membros'}</T>
          <T tam={12} cor={cores.texto2} linhas={2} style={{ marginTop: 1, lineHeight: 16 }}>{sub}</T>
        </View>
      </View>
      <View style={st.acoes}>{acoes}</View>
    </View>
  );
}

/* uma ação em pílula, na coluna ao lado dos membros: escura ou verde */
export function PilulaAcao({ icone, titulo, verde, diagonal, aoPressionar }: { icone: NomeIcone; titulo: string; verde?: boolean; diagonal?: boolean; aoPressionar: () => void }) {
  const cor = verde ? '#ffffff' : cores.texto;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={titulo} onPress={aoPressionar}
      style={({ pressed, hovered }: Toque) => [st.acao, verde ? { backgroundColor: hovered ? VERDE.sobre : cores.acao, borderColor: 'transparent' } : hovered && { backgroundColor: cores.cartao2 }, pressed && { opacity: 0.8 }]}>
      <View style={diagonal ? { transform: [{ rotate: '-45deg' }] } : null}><Icone nome={icone} tamanho={16} cor={cor} /></View>
      <T tam={13.5} peso="500" cor={cor} linhas={1}>{titulo}</T>
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  hero: { overflow: 'hidden' },
  cheia: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  miolo: { flex: 1, paddingHorizontal: 20, paddingBottom: 18 },
  titulo: { marginTop: 22, gap: 14, alignItems: 'flex-start' },
  etiqueta: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 13, borderRadius: 16, backgroundColor: VERDE.botao },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pilula: {
    flexDirection: 'row', alignItems: 'center', gap: 7, height: 36, paddingHorizontal: 13, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.34)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as object) : null),
  },
  linhaMembros: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginTop: 14 },
  membros: { flex: 1.12, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 26, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
  rostos: { width: 66, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center' },   // dois por linha (36 + 36 - 6)
  rosto: { borderRadius: 18, borderWidth: 2, borderColor: cores.tinta === '255,255,255' ? '#1c1c1c' : '#ffffff' },
  acoes: { flex: 1, minWidth: 0, gap: 8 },
  acao: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 24, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
}));
