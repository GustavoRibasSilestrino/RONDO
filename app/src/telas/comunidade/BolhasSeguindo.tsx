/* O alto do feed (pedido do dono, 2026-12-21, com referência): as pessoas que você SEGUE, em bolhas redondas de tamanhos
   diferentes, espalhadas e sumindo aos poucos para baixo; no meio, a sua foto maior com o + de publicar. Tocar numa bolha abre
   o perfil da pessoa. Quem você segue vem do servidor (GET /pessoas/{você}/seguindo). Sem ninguém, um convite para procurar
   gente pela lupa. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { lerSeguindo, resumoSocial } from '../../api/social';
import type { Pessoa } from '../../api/social';
import { Icone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { cores, estilos } from '../../tema';
import { Avatar } from './Avatar';

/* os lugares das bolhas: x em % da largura (o centro da bolha), y em px, o tamanho e a força (as de baixo e das pontas somem) */
const LUGARES: { x: number; y: number; t: number; o: number }[] = [
  { x: 22, y: 34, t: 44, o: 1 }, { x: 78, y: 30, t: 46, o: 1 }, { x: 36, y: 6, t: 36, o: 0.95 }, { x: 64, y: 4, t: 34, o: 0.95 },
  { x: 8, y: 66, t: 36, o: 0.8 }, { x: 92, y: 62, t: 38, o: 0.8 }, { x: 38, y: 96, t: 44, o: 0.7 }, { x: 62, y: 98, t: 40, o: 0.7 },
  { x: 14, y: 4, t: 28, o: 0.7 }, { x: 87, y: 2, t: 30, o: 0.7 }, { x: 24, y: 112, t: 34, o: 0.5 }, { x: 78, y: 112, t: 36, o: 0.5 },
  { x: 50, y: 132, t: 30, o: 0.4 }, { x: 4, y: 116, t: 26, o: 0.35 }, { x: 96, y: 118, t: 28, o: 0.35 }, { x: 52, y: 162, t: 24, o: 0.25 },
];
const ALTURA = 176;

export function BolhasSeguindo({ aoPublicar, aoAbrirPerfil, aoProcurar }: { aoPublicar: () => void; aoAbrirPerfil: (p: Pessoa) => void; aoProcurar: () => void }) {
  const { estado, versaoSocial } = useLoja();
  const [gente, setGente] = useState<Pessoa[] | null>(null);
  useEffect(() => {
    let vivo = true;
    resumoSocial()
      .then((r) => lerSeguindo(r.id))
      .then((p) => { if (vivo) setGente(p.itens); })
      .catch(() => { if (vivo) setGente([]); });
    return () => { vivo = false; };
  }, [versaoSocial]);

  const lista = (gente ?? []).slice(0, LUGARES.length);
  const vazio = gente !== null && !gente.length;
  return (
    <View style={[st.area, vazio && { height: 150 }]}>
      {lista.map((p, i) => {
        const l = LUGARES[i];
        return (
          <Pressable
            key={p.id} accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${p.nome}`} onPress={() => aoAbrirPerfil(p)} hitSlop={2}
            style={({ pressed }) => [st.bolha, { left: `${l.x}%`, top: l.y, marginLeft: -l.t / 2, opacity: pressed ? l.o * 0.7 : l.o }]}
          >
            <Avatar nome={p.nome} tamanho={l.t} foto={p.foto ?? undefined} />
          </Pressable>
        );
      })}
      {/* você, no meio, com o + de publicar */}
      <Pressable accessibilityRole="button" accessibilityLabel="Nova publicação" onPress={aoPublicar} style={({ pressed }) => [st.eu, pressed && { transform: [{ scale: 0.96 }] }]}>
        <View style={st.euAnel}><Avatar nome={estado.usuario?.nome ?? 'Você'} voce tamanho={66} /></View>
        <View style={st.mais}><Icone nome="mais" tamanho={14} cor={cores.fundo} espessura={2.4} /></View>
      </Pressable>
      {vazio ? (
        <Pressable accessibilityRole="button" onPress={aoProcurar} style={st.convite}>
          <T tam={13.5} cor={cores.texto2} style={{ textAlign: 'center' }}>Quem você segue aparece aqui. <T tam={13.5} peso="500" cor={cores.destaque2}>Procurar pessoas</T></T>
        </Pressable>
      ) : null}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  area: { height: ALTURA, marginHorizontal: -8, marginTop: 2, marginBottom: 8 },
  bolha: { position: 'absolute', borderRadius: 999, borderWidth: 2, borderColor: cores.fundo, backgroundColor: cores.fundo, boxShadow: `0 6px 14px -8px ${cores.sombra}` },
  eu: { position: 'absolute', left: '50%', top: 24, marginLeft: -37, zIndex: 3 },
  euAnel: { borderRadius: 40, borderWidth: 4, borderColor: cores.fundo, backgroundColor: cores.fundo, boxShadow: `0 10px 22px -10px ${cores.sombra}` },
  mais: { position: 'absolute', left: 27, bottom: -8, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.texto, borderWidth: 2, borderColor: cores.fundo },
  convite: { position: 'absolute', left: 0, right: 0, bottom: 6, paddingHorizontal: 20 },
}));
