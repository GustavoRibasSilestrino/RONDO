/* Os treinos da pessoa em cartões que deslizam para o lado (desde 2026-12-18, a partir de uma referência do dono: um painel de
   treino escuro, com cartões de programa de brilho verde-limão desfocado). Antes eram pastas empilhadas (PilhaPastas.tsx).
   Cada cartão mostra o nome do treino, quantos exercícios e minutos, quando foi feito pela última vez e uma seta num círculo;
   embaixo, uma mancha de luz verde-limão, com um desenho diferente em cada cartão. Tocar abre o treino. O último cartão cria
   um treino novo. */
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { Rotina } from '../dados';
import { Icone } from './Icone';
import { T } from './Ui';

const LARG = 168;
const ALT = 214;
const FUNDO = '#10140b';
const LIMA = '#c9ef7a';

/* três desenhos de luz, para os cartões não ficarem iguais: posição e tamanho das duas manchas */
const LUZES = [
  [{ cx: 0.38, cy: 0.86, rx: 0.62, ry: 0.42 }, { cx: 0.78, cy: 0.64, rx: 0.32, ry: 0.26 }],
  [{ cx: 0.55, cy: 0.9, rx: 0.7, ry: 0.36 }, { cx: 0.3, cy: 0.66, rx: 0.3, ry: 0.3 }],
  [{ cx: 0.66, cy: 0.84, rx: 0.56, ry: 0.44 }, { cx: 0.2, cy: 0.94, rx: 0.36, ry: 0.22 }],
];

function Luz({ indice }: { indice: number }) {
  const manchas = LUZES[indice % LUZES.length];
  return (
    <Svg width={LARG} height={ALT} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <RadialGradient id={`luz-${indice}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={LIMA} stopOpacity={0.95} />
          <Stop offset="0.45" stopColor="#8fbf3c" stopOpacity={0.55} />
          <Stop offset="1" stopColor={FUNDO} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {manchas.map((m, k) => (
        <Ellipse key={k} cx={m.cx * LARG} cy={m.cy * ALT} rx={m.rx * LARG} ry={m.ry * ALT} fill={`url(#luz-${indice})`} opacity={k ? 0.7 : 1} />
      ))}
    </Svg>
  );
}

export function CartoesTreino({ rotinas, ultimaVez, aoAbrir, aoNovo }: {
  rotinas: Rotina[];
  ultimaVez: (id: string) => string | null;   // "há 3 dias", "hoje" ou null (nunca feito)
  aoAbrir: (id: string) => void;
  aoNovo: () => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 20 }} style={{ marginHorizontal: -2 }}>
      {rotinas.map((r, i) => {
        const quando = ultimaVez(r.id);
        return (
          <Pressable
            key={r.id} accessibilityRole="button"
            accessibilityLabel={`${r.nome}${r.sugerida ? ', sugestão' : ''}. ${r.exercicios.length} exercícios, ${r.minutos} minutos.${quando ? ` Feito ${quando}.` : ''} Toque para abrir.`}
            onPress={() => aoAbrir(r.id)}
            style={({ pressed }) => [{ width: LARG, height: ALT, borderRadius: 26, overflow: 'hidden', backgroundColor: FUNDO, padding: 16 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
          >
            <Luz indice={i} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T tam={16} peso="300" cor="#ffffff" linhas={2} style={{ lineHeight: 21 }}>{r.nome}</T>
                <T tam={12} cor="rgba(255,255,255,0.62)" style={{ marginTop: 4 }}>{r.exercicios.length} exerc. · {r.minutos} min</T>
              </View>
              <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.18)' }}>
                <Icone nome="setaDireita" tamanho={15} cor="#ffffff" />
              </View>
            </View>
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {r.sugerida ? (
                <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(16,20,11,0.55)' }}>
                  <T tam={10} peso="400" cor="#ffffff">Sugestão</T>
                </View>
              ) : null}
              <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(16,20,11,0.55)' }}>
                <T tam={10} peso="400" cor="#ffffff">{quando ? `Feito ${quando}` : 'Ainda não feito'}</T>
              </View>
            </View>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button" accessibilityLabel="Criar um treino novo" onPress={aoNovo}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ width: 120, height: ALT, borderRadius: 26, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', gap: 10 }, (pressed || hovered) && { backgroundColor: 'rgba(255,255,255,0.05)' }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="mais" tamanho={18} cor="#ffffff" />
        </View>
        <T tam={13} cor="rgba(255,255,255,0.75)">Novo treino</T>
      </Pressable>
    </ScrollView>
  );
}
