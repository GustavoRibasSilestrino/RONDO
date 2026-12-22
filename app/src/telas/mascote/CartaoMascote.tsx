/* A aba do cabide, no perfil: o mascote da pessoa com o outfit de agora. Desenho de 2026-12-22 (o dono pediu a tela mais moderna e
   bonita; antes era uma caixa preta de cantos retos): o mascote no meio, maior que o painel, com a cabeça saindo por cima e um
   piso iluminado nos pés; dos lados, o que ele veste em cada parte do corpo (tocar abre o provador nela); embaixo, o nome, o outfit
   e os dois caminhos, em pílulas como as do resto do perfil. Acompanha o tema claro e o escuro.
   É uma foto dele (e não o 3D), para o perfil abrir leve. Quem ainda não tem um mascote vê o convite para criar. */
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { FOTOS_MASCOTE } from '../../componentes/PalcoMascote';
import { T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { useTema } from '../../estado/tema';
import { lookAtual, vestidas } from '../../lib/personagem';
import { PARTES, PECAS, PECAS_INICIAIS, type ParteCorpo } from '../../lib/roupas';
import { cores, estilos, VERDE } from '../../tema';
import { foco, NomeDegrade } from './base';

type Estado = { pressed: boolean; hovered?: boolean; focused?: boolean };
const SAI = 46;              // quanto a cabeça passa da borda de cima do painel
const FOTO = { l: 620, a: 1200, topo: 58, pes: 1156 };   // a foto do mascote: o tamanho dela e onde começam a cabeça e o chão

export function CartaoMascote({ aoCriar, aoProvador, aoFoto }: { aoCriar: () => void; aoProvador: (parte?: ParteCorpo) => void; aoFoto: () => void }) {
  const p = useLoja().estado.personagem;
  const claro = useTema().tema === 'claro';
  const [w, setW] = useState(0);
  const usando = p ? vestidas(lookAtual(p)) : PECAS_INICIAIS;

  /* o tamanho do mascote e dos espaços dos lados, pela largura que houver */
  const alto = w < 420 ? 390 : 450;
  const escala = alto / (FOTO.pes - FOTO.topo);
  const lado = w < 310 ? 56 : w < 420 ? 64 : 76;
  const corpo = 365 * escala;
  const margem = Math.max(14, Math.round((w - corpo) / 2 - lado - (w < 420 ? 14 : 44)));
  const alturaLado = 2 * (lado + 22) + 20;
  const topoLado = SAI + Math.round((alto - SAI - alturaLado) / 2);
  const coluna = (de: number) => PARTES.slice(de, de + 2).map((x) => {
    const peca = PECAS.find((y) => y.parte === x.id && usando.includes(y.id));
    return <Espaco key={x.id} lado={lado} nome={x.nome} icone={x.icone} peca={peca} aoPressionar={() => aoProvador(x.id)} />;
  });

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={st.caixa}>
      <View style={st.painel}><Cena claro={claro} /></View>

      <View style={{ height: alto }}>
        <View pointerEvents="none" style={[st.piso, { top: alto - 44 }]}><Piso claro={claro} /></View>
        {w > 0 ? (
          <Pressable
            focusable={false} accessible={false} importantForAccessibility="no" onPress={() => (p ? aoProvador() : aoCriar())}
            style={{ position: 'absolute', left: (w - corpo) / 2 - 8, width: corpo + 16, top: 0, height: alto }}
          >
            <Image source={FOTOS_MASCOTE.homem.corpo} resizeMode="contain" style={{ position: 'absolute', top: -FOTO.topo * escala, left: 8 + corpo / 2 - ((131 + 496) / 2) * escala, width: FOTO.l * escala, height: FOTO.a * escala }} accessibilityIgnoresInvertColors />
          </Pressable>
        ) : null}
        {p && w > 0 ? (
          <>
            <View style={[st.lado, { left: margem, top: topoLado }]}>{coluna(0)}</View>
            <View style={[st.lado, { right: margem, top: topoLado }]}>{coluna(2)}</View>
          </>
        ) : null}
      </View>

      <View style={st.textos}>
        <T tam={p && p.nome.length > 13 ? 24 : 30} peso="500" centro linhas={p ? 1 : 2} style={st.nome}>{p ? p.nome : 'Crie o seu mascote'}</T>
        {p ? <NomeDegrade texto={lookAtual(p).nome} claro={claro} /> : (
          <T tam={14.5} cor={cores.texto2} centro style={{ lineHeight: 22, maxWidth: 320 }}>Dê um nome a ele, vista as roupas que ganhar e tire fotos juntos.</T>
        )}
      </View>

      <View style={st.acoes}>
        <Pressable accessibilityRole="button" onPress={() => (p ? aoProvador() : aoCriar())} style={(e: Estado) => [st.principal, { backgroundColor: e.pressed ? VERDE.toque : e.hovered ? VERDE.sobre : VERDE.botao }, foco(e)]}>
          {p ? <Icone nome="cabide" tamanho={19} cor="#ffffff" /> : null}
          <T tam={15.5} peso="500" cor="#ffffff" linhas={1}>{!p ? 'Criar mascote' : w < 320 ? 'Provador' : 'Abrir o provador'}</T>
        </Pressable>
        {p ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Foto com ${p.nome}`} onPress={aoFoto} style={(e: Estado) => [st.segunda, (e.hovered || e.pressed) && { backgroundColor: `rgba(${cores.tinta},0.18)` }, foco(e)]}>
            <Icone nome="camera" tamanho={19} cor={cores.texto} />
            <T tam={15.5} peso="500" linhas={1}>Foto</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/* uma parte do corpo: a peça que ele está usando ou, vazia, o desenho dela apagado */
function Espaco({ lado, nome, icone, peca, aoPressionar }: { lado: number; nome: string; icone: NomeIcone; peca?: (typeof PECAS)[number]; aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={peca ? `${nome}: ${peca.nome}. Trocar no provador` : `${nome}: sem peça. Ver no provador`} onPress={aoPressionar} style={{ width: lado, alignItems: 'center', gap: 4 }}>
      {(e: Estado) => (
        <>
          <View style={[st.espaco, { width: lado, height: lado, borderRadius: lado * 0.31 }, peca ? st.espacoCheio : null, (e.hovered || e.pressed) && { backgroundColor: `rgba(${cores.tinta},0.2)` }, foco(e)]}>
            {peca ? <Image source={peca.foto} resizeMode="contain" style={{ width: lado * 0.76, height: lado * 0.76 }} accessibilityIgnoresInvertColors /> : <Icone nome={icone} tamanho={lado * 0.4} cor={cores.texto3} />}
          </View>
          <T tam={12} peso="400" centro linhas={1} cor={peca ? cores.texto : cores.texto2} style={{ height: 18, lineHeight: 18 }}>{nome}</T>
        </>
      )}
    </Pressable>
  );
}

/* o fundo do painel: a luz verde atrás do mascote, que some até as bordas */
function Cena({ claro }: { claro: boolean }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="mascoteFundo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={claro ? '#ffffff' : '#1d2621'} />
          <Stop offset="1" stopColor={claro ? '#e3ece6' : '#0c0f0d'} />
        </LinearGradient>
        <RadialGradient id="mascoteLuz" cx="50%" cy="40%" rx="52%" ry="44%">
          <Stop offset="0" stopColor={claro ? '#86d9a5' : '#2f8a55'} stopOpacity={claro ? 0.6 : 0.62} />
          <Stop offset="0.5" stopColor={claro ? '#b9e6ca' : '#1f5337'} stopOpacity={claro ? 0.36 : 0.38} />
          <Stop offset="1" stopColor={claro ? '#e3ece6' : '#0c0f0d'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill="url(#mascoteFundo)" />
      <Rect width="100" height="100" fill="url(#mascoteLuz)" />
    </Svg>
  );
}

/* o piso: um disco iluminado com dois anéis finos e a sombra dos pés */
function Piso({ claro }: { claro: boolean }) {
  const anel = claro ? '#15803d' : '#4ade80';
  return (
    <Svg width={300} height={84} viewBox="0 0 300 84">
      <Defs>
        <RadialGradient id="pisoLuz" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={anel} stopOpacity={claro ? 0.3 : 0.4} />
          <Stop offset="0.62" stopColor={anel} stopOpacity={claro ? 0.12 : 0.14} />
          <Stop offset="1" stopColor={anel} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="pisoSombra" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000000" stopOpacity={claro ? 0.34 : 0.7} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="pisoAnel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={anel} stopOpacity={0.12} />
          <Stop offset="1" stopColor={anel} stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={150} cy={42} rx={148} ry={40} fill="url(#pisoLuz)" />
      <Ellipse cx={150} cy={42} rx={112} ry={29} fill="none" stroke="url(#pisoAnel)" strokeWidth={1.5} />
      <Ellipse cx={150} cy={42} rx={136} ry={36} fill="none" stroke="url(#pisoAnel)" strokeWidth={1} strokeOpacity={0.4} />
      <Ellipse cx={150} cy={41} rx={78} ry={15} fill="url(#pisoSombra)" />
    </Svg>
  );
}

const st = estilos(() => StyleSheet.create({
  caixa: { marginTop: 24, paddingBottom: 16 },
  painel: { position: 'absolute', left: 0, right: 0, top: SAI, bottom: 0, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: cores.linha },
  piso: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  lado: { position: 'absolute', gap: 20 },
  espaco: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: cores.linha, backgroundColor: `rgba(${cores.tinta},0.06)` },
  espacoCheio: { borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.12)` },
  textos: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 42, gap: 2 },
  nome: { letterSpacing: -0.6, lineHeight: 38 },
  acoes: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 18 },
  principal: { flex: 1, minHeight: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10 },
  segunda: { minHeight: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, backgroundColor: `rgba(${cores.tinta},0.1)` },
}));
