/* Os treinos da pessoa numa pilha de cartões, como numa carteira (desde 2026-12-26, pedido do dono, com referência): cada cartão deixa
   à mostra a faixa de cima, com o nome e quando foi feito, e o da frente aparece inteiro, com o tempo, o Começar e os botões da capa e
   de abrir. A ordem ajuda a escolher: na frente fica o treino há mais tempo parado (ou nunca feito); no fundo, o mais recente.
   Tocar numa faixa abre o treino. A capa é a foto que a pessoa escolheu ou uma luz do RONDO (CapaDoTreino.tsx). */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Rotina } from '../dados';
import { haQuanto } from '../lib/datas';
import { estilos } from '../tema';
import { ImagemCapa } from './CapaDoTreino';
import { Icone, type NomeIcone } from './Icone';
import { T } from './Ui';

const FAIXA = 64;
const ALTO = 248;

type Props = {
  rotinas: Rotina[];
  ultimaData: (id: string) => string | null;   // o dia do último treino feito com essa rotina, ou null
  aoAbrir: (id: string) => void; aoComecar: (id: string) => void; aoCapa: (id: string) => void;
};

export function PilhaTreinos({ rotinas, ultimaData, aoAbrir, aoComecar, aoCapa }: Props) {
  /* a luz acompanha o treino (a posição dele na lista), e não o lugar na pilha: fazer um treino muda a ordem, não a cor */
  const pilha = rotinas.map((r, i) => ({ r, luz: i, data: ultimaData(r.id) })).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));
  const frente = pilha.length - 1;
  return (
    /* o vão de baixo deixa o último cartão passar do + verde, que cria o treino novo */
    <View style={{ height: FAIXA * frente + ALTO, marginBottom: 60 }}>
        {pilha.map(({ r, luz, data }, i) => (
          <View key={r.id} style={[st.cartao, { top: FAIXA * i, zIndex: i }]}>
            <ImagemCapa foto={r.foto} luz={luz} />
            <Pressable
              accessibilityRole="button" accessibilityLabel={`Abrir ${r.nome}. ${r.exercicios.length} ${r.exercicios.length === 1 ? 'exercício' : 'exercícios'}, ${r.minutos} minutos. ${data ? `Feito ${haQuanto(data)}` : 'Ainda não feito'}`}
              onPress={() => aoAbrir(r.id)} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.faixa, (pressed || hovered) && { backgroundColor: 'rgba(255,255,255,0.08)' }]}
            >
              <T tam={17} peso="400" cor="#ffffff" linhas={1} style={{ flex: 1, letterSpacing: -0.2 }}>{r.nome}</T>
              <T tam={13} cor="rgba(255,255,255,0.88)" linhas={1}>{data ? haQuanto(data) : 'Ainda não feito'}</T>
            </Pressable>
            {i === frente ? (
              <View style={st.corpo}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                  <T tam={68} peso="200" cor="#ffffff" style={{ lineHeight: 76 }}>{r.minutos}</T>
                  <T tam={16} cor="rgba(255,255,255,0.9)">min</T>
                  <View style={{ flex: 1 }} />
                  <T tam={14} cor="rgba(255,255,255,0.9)">{r.exercicios.length} {r.exercicios.length === 1 ? 'exercício' : 'exercícios'}</T>
                </View>
                <View style={st.acoes}>
                  <Redondo icone="imagem" rotulo={`Trocar a capa de ${r.nome}`} aoPressionar={() => aoCapa(r.id)} />
                  <Pressable accessibilityRole="button" accessibilityLabel={`Começar ${r.nome}`} onPress={() => aoComecar(r.id)}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.comecar, (pressed || hovered) && { backgroundColor: '#ffffff' }]}>
                    <T tam={16} peso="500" cor="#0b1a10">Começar</T>
                  </Pressable>
                  <Redondo icone="setaDireita" rotulo={`Ver os exercícios de ${r.nome}`} aoPressionar={() => aoAbrir(r.id)} />
                </View>
              </View>
            ) : null}
          </View>
        ))}
    </View>
  );
}

function Redondo({ icone, rotulo, aoPressionar }: { icone: NomeIcone; rotulo: string; aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.redondo, (pressed || hovered) && { backgroundColor: 'rgba(255,255,255,0.3)' }]}>
      <Icone nome={icone} tamanho={20} cor="#ffffff" />
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  cartao: {
    position: 'absolute', left: 0, right: 0, height: ALTO, borderRadius: 28, overflow: 'hidden', backgroundColor: '#0d2417',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', boxShadow: '0 -14px 26px -16px rgba(0,0,0,0.7)',
  },
  faixa: { flexDirection: 'row', alignItems: 'center', gap: 12, height: FAIXA, paddingHorizontal: 20 },
  corpo: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 18 },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  comecar: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.92)' },
  redondo: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
}));
