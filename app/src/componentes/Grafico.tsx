/* Os gráficos do app. Desde 2026-12-26 (pedido do dono, com referência) todos têm o mesmo desenho: uma onda de cápsulas verdes de
   luz sobre um eixo no meio, cada uma com um fio fino atrás. Dois jeitos de ler, conforme o dado:
   - GraficoBarras (QUANTIAS: dias ativos, toneladas): o COMPRIMENTO da cápsula é o valor, a partir de zero;
   - GraficoNivel (NÍVEIS ao longo do tempo: 1RM, peso): cápsulas do mesmo tamanho, e a ALTURA em que ela está é o valor. Uma barra
     a partir de zero quase não mostraria a diferença entre 80 e 84 kg, e cortar a base da barra exageraria.
   A última cápsula é a de agora: acesa, com o valor escrito em cima. Tocar (ou passar o mouse) numa outra mostra o valor dela. */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cores } from '../tema';
import { T } from './Ui';

/* as pontas claras e o pé fundo, num verde só. Sobre o cartão, a cápsula mais apagada ainda passa de 3:1 */
const verdes = (): { acesa: [string, string, string]; apagada: [string, string, string]; recorde: [string, string, string] } => (cores.tinta === '255,255,255'
  ? { acesa: ['#86efac', '#22c55e', '#15803d'], apagada: ['#2f9e58', '#1b7f43', '#14663a'], recorde: ['#d9f99d', '#84cc16', '#4d7c0f'] }
  : { acesa: ['#22a55a', '#15803d', '#0d5a2b'], apagada: ['#7cc79a', '#56ae7b', '#3f9666'], recorde: ['#84a71a', '#65850f', '#4d6a0b'] });

type Capsula = { topo: number; alto: number; valor: string; rotulo: string; vazia?: boolean; recorde?: boolean };

const TEXTO = 20;    // a faixa do valor, no alto
const PE = 20;       // a faixa dos rótulos, embaixo

function Onda({ capsulas, largura, altura, rotulos, parado, resumo }: { capsulas: Capsula[]; largura: number; altura: number; rotulos?: string[]; parado?: boolean; resumo: string }) {
  const [tocada, setTocada] = useState<number | null>(null);
  const n = capsulas.length;
  const cor = verdes();
  const passo = largura / Math.max(n, 1);
  const grossa = Math.max(5, Math.min(15, passo * 0.46));
  const atual = tocada !== null && tocada < n ? tocada : n - 1;
  const area = altura - TEXTO - (rotulos ? PE : 0);
  const texto = capsulas[atual];
  /* com muitas colunas, só alguns rótulos, sem um encostar no outro */
  const cada = Math.max(1, Math.ceil(34 / passo));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={resumo} style={{ width: largura, height: altura }}>
      {texto ? (
        <View pointerEvents="none" style={[st.valor, { left: Math.max(0, Math.min(largura - 110, passo * (atual + 0.5) - 55)), alignItems: passo * (atual + 0.5) > largura - 55 ? 'flex-end' : passo * (atual + 0.5) < 55 ? 'flex-start' : 'center' }]}>
          <T tam={12} peso="500" linhas={1}>{texto.valor}{tocada !== null && texto.rotulo ? <T tam={12} cor={cores.texto2}>{`  ${texto.rotulo}`}</T> : null}</T>
        </View>
      ) : null}
      {capsulas.map((c, i) => {
        const acesa = i === atual;
        return (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: passo * i, top: TEXTO, width: passo, height: area, alignItems: 'center' }}>
            <LinearGradient colors={[`rgba(${cores.tinta},0)`, `rgba(${cores.tinta},0.16)`, `rgba(${cores.tinta},0)`]} style={{ position: 'absolute', top: 0, bottom: 0, width: 1 }} />
            <View style={{ position: 'absolute', top: c.topo, height: Math.max(c.alto, grossa), width: grossa, borderRadius: grossa, overflow: 'hidden', ...(acesa && !c.vazia ? { boxShadow: '0 5px 16px -3px rgba(34,197,94,0.5)' } : null) }}>
              {c.vazia ? <View style={{ flex: 1, backgroundColor: `rgba(${cores.tinta},0.16)` }} />
                : <LinearGradient colors={c.recorde ? cor.recorde : acesa ? cor.acesa : cor.apagada} locations={[0, 0.45, 1]} style={{ flex: 1 }} />}
            </View>
          </View>
        );
      })}
      {rotulos ? (
        <View pointerEvents="none" style={[st.rotulos, { height: PE }]}>
          {rotulos.map((r, i) => (
            <View key={i} style={{ width: passo, alignItems: 'center' }}>
              {(n - 1 - i) % cada === 0 ? <T tam={11} cor={i === atual ? cores.texto : cores.texto3} linhas={1} style={{ width: Math.max(passo, 34), maxWidth: Math.max(passo, 34), textAlign: i === n - 1 && cada > 1 ? 'right' : 'center' }}>{r}</T> : null}
            </View>
          ))}
        </View>
      ) : null}
      {parado ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
          {capsulas.map((_, i) => (
            <Pressable key={i} focusable={false} onPress={() => setTocada((x) => (x === i ? null : i))} onHoverIn={() => setTocada(i)} onHoverOut={() => setTocada(null)} style={{ width: passo, height: '100%' }} />
          ))}
        </View>
      )}
    </View>
  );
}

/* ---------- quantias: o comprimento é o valor ---------- */
export function GraficoBarras({ valores, rotulos, largura, altura = 130, maximo, formato = (v) => String(Math.round(v)), parado }: {
  valores: number[]; rotulos?: string[]; largura: number; altura?: number;
  maximo?: number;                      // o valor da cápsula inteira (os 7 dias da semana); sem ele, o maior da lista
  formato?: (v: number) => string;
  parado?: boolean;                     // sem toque: dentro de um cartão que já é um botão
}) {
  const area = altura - TEXTO - (rotulos ? PE : 0);
  const max = Math.max(maximo ?? 0, ...valores, 0.0001);
  const capsulas = valores.map((v, i) => {
    const alto = (v / max) * area;
    return { topo: (area - alto) / 2 - (v > 0 ? 0 : 4), alto, valor: formato(v), rotulo: rotulos?.[i] ?? '', vazia: v <= 0 };
  });
  return <Onda capsulas={capsulas} largura={largura} altura={altura} rotulos={rotulos} parado={parado} resumo={`Gráfico. ${valores.map((v, i) => `${rotulos?.[i] ? `${rotulos[i]}: ` : ''}${formato(v)}`).join(', ')}.`} />;
}

/* ---------- níveis: a altura em que a cápsula está é o valor ---------- */
export type Ponto = { valor: number; rotulo: string; recorde?: boolean };

export function GraficoNivel({ pontos, largura, altura = 140, formato = (v) => String(Math.round(v)), parado, resumo }: { pontos: Ponto[]; largura: number; altura?: number; formato?: (v: number) => string; parado?: boolean; resumo?: string }) {
  /* só o que cabe com folga: os mais recentes */
  const vistos = pontos.slice(-Math.max(2, Math.floor(largura / 14)));
  const area = altura - TEXTO;
  const alto = area * 0.36;
  const vs = vistos.map((p) => p.valor);
  const min = Math.min(...vs), max = Math.max(...vs);
  const capsulas = vistos.map((p) => ({ topo: (area - alto) * (max > min ? 1 - (p.valor - min) / (max - min) : 0.5), alto, valor: formato(p.valor), rotulo: p.rotulo, recorde: p.recorde }));
  return (
    <Onda capsulas={capsulas} largura={largura} altura={altura} parado={parado}
      resumo={resumo ?? `Gráfico com ${vistos.length} registros. De ${formato(vs[0])} para ${formato(vs[vs.length - 1])}. O menor foi ${formato(min)} e o maior, ${formato(max)}.`} />
  );
}

const st = StyleSheet.create({
  valor: { position: 'absolute', top: 0, width: 110, height: TEXTO },
  rotulos: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
});
