/* A tela de planos (pedido do dono, 2026-11-18, inspirada numa referência): tela cheia escura com a luz roxa, o RONDO PRO no alto,
   um gráfico da constância subindo semana a semana (a promessa do app: vencer quem você foi ontem), o que o PRO inclui e os dois
   planos, mensal e anual, para escolher. AINDA SEM PAGAMENTO NO APP: o botão de assinar leva para os planos no site (2026-11-18). É a única tela de plano do app:
   todas as estrelas (Perfil, menu lateral, avisos de PRO) abrem esta. Os preços são os do site (vitrine/src/components/Sections.tsx). Fecha no X, no voltar do Android ou deslizando para a
   direita. */
import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLoja } from '../estado/loja';
import { SITE } from '../telas/Login';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { larguraMax, cores, estilos } from '../tema';
import { DeslizarParaVoltar } from './Deslizar';
import { useAviso } from './Estrutura';
import { FundoCena } from './FundoCena';
import { GraficoNivel } from './Grafico';
import { Icone, NomeIcone } from './Icone';
import { NomeMarca } from './Marca';
import { Botao, T } from './Ui';

type Plano = 'mensal' | 'anual';
const PRECOS = { mensal: 'R$ 44,90', anual: 'R$ 329,90', anualCheio: 'R$ 538,80', anualPorMes: 'R$ 27,49/mês' };

/* o que o PRO inclui (2026-11-18, pedido do dono: benefícios mais fortes). O que ainda não existe no app está marcado "em breve" */
const INCLUI: { icone: NomeIcone; texto: string }[] = [
  { icone: 'verificado', texto: 'Selo de verificado no seu perfil' },
  { icone: 'ia', texto: 'RONDO AI monta e ajusta o seu treino e a sua dieta (em breve)' },
  { icone: 'evolucao', texto: 'Estatísticas completas e o seu progresso semana a semana' },
  { icone: 'recado', texto: 'Recados para o futuro sem limite' },
  { icone: 'grupo', texto: 'Clubes VIP e o seu clube em destaque na busca' },
  { icone: 'trofeu', texto: 'Ranking com prêmios e roupas exclusivas para o seu personagem (em breve)' },
  { icone: 'camera', texto: 'Análise da execução com a câmera sem limite' },
];

/* a curva da constância: sobe aos poucos, com degraus, como a vida real (não uma reta perfeita) */
const PONTOS = [0.18, 0.22, 0.2, 0.31, 0.36, 0.34, 0.46, 0.52, 0.5, 0.63, 0.72, 0.86];

/* o mesmo desenho dos gráficos do app (Grafico.tsx): é uma ilustração da ideia, sem números */
function Grafico({ largura }: { largura: number }) {
  return (
    <View>
      <GraficoNivel pontos={PONTOS.map((v, i) => ({ valor: v, rotulo: `Semana ${i + 1}` }))} largura={largura} altura={170} formato={() => ''} parado resumo="Ilustração: a sua constância subindo ao longo de 12 semanas" />
      <View style={st.eixo}>
        <T tam={13} cor={cores.texto2}>Você hoje</T>
        <T tam={13} peso="500">Você em 12 semanas</T>
      </View>
    </View>
  );
}

export function TelaPlanos({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const avisar = useAviso();
  const { estado } = useLoja();
  const [plano, setPlano] = useState<Plano>('anual');
  const coluna = Math.min(width, larguraMax) - 40;

  const Cartao = ({ id, titulo, preco, sub, riscado, selo }: { id: Plano; titulo: string; preco: string; sub?: string; riscado?: string; selo?: string }) => {
    const ativo = plano === id;
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: ativo }} accessibilityLabel={`${titulo}: ${preco}${sub ? `, ${sub}` : ''}`} onPress={() => setPlano(id)}
        style={[st.plano, ativo && st.planoAtivo]}>
        {selo ? <View style={st.selo}><T tam={10.5} peso="500" cor="#ffffff" style={{ letterSpacing: 0.8 }}>{selo}</T></View> : null}
        <T tam={12} peso="500" cor={ativo ? cores.destaque2 : cores.texto3} style={{ letterSpacing: 1.6 }}>{titulo}</T>
        {riscado ? <T tam={12.5} cor={cores.texto3} style={{ textDecorationLine: 'line-through', marginTop: 4 }}>{riscado}</T> : <View style={{ height: 22 }} />}
        <T tam={24} peso="500" style={{ marginTop: 2 }}>{preco}</T>
        <T tam={12.5} cor={ativo ? cores.destaque2 : cores.texto3} style={{ minHeight: 18 }}>{sub ?? 'por mês'}</T>
        <View style={[st.marca, ativo && st.marcaAtiva]}>{ativo ? <Icone nome="ok" tamanho={13} cor="#ffffff" espessura={2.6} /> : null}</View>
      </Pressable>
    );
  };

  return (
    <Modal visible={aberto} animationType="slide" onRequestClose={aoFechar} statusBarTranslucent>
      <View style={st.tela}>
        <FundoCena cena="picos" />
        <DeslizarParaVoltar aoVoltar={aoFechar}>
          <View style={[st.coluna, { paddingTop: insets.top + 8 }]}>
            <View style={st.topo}>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={aoFechar} hitSlop={4} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fechar, (pressed || hovered) && { backgroundColor: cores.cartao2 }]}>
                <Icone nome="fechar" tamanho={20} cor={cores.texto} />
              </Pressable>
              <View style={st.titulo} pointerEvents="none">
                <NomeMarca altura={20} cor={cores.tinta === '255,255,255' ? '#ffffff' : cores.texto} />
                <T tam={20} peso="500" cor={cores.destaque2} style={{ letterSpacing: 1 }}>PRO</T>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
              <T tam={15} style={{ fontStyle: 'italic', marginTop: 6 }} cor={cores.texto2}>Cada semana um pouco melhor que a outra</T>
              <View style={{ marginTop: 8 }}><Grafico largura={coluna} /></View>

              <T tam={26} peso="500" centro style={{ marginTop: 18, letterSpacing: -0.4 }}>Vença quem você foi ontem</T>
              <T tam={14.5} centro cor={cores.texto2} style={{ marginTop: 6, lineHeight: 21 }}>Treino, dieta e recados conectados, para você evoluir no seu ritmo.</T>

              <View style={{ gap: 10, marginTop: 20 }}>
                {INCLUI.map((i) => (
                  <View key={i.texto} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={st.inclui}><Icone nome={i.icone} tamanho={16} cor={cores.destaque2} /></View>
                    <T tam={14} style={{ flex: 1 }}>{i.texto}</T>
                  </View>
                ))}
              </View>

              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 12, marginTop: 26 }}>
                <Cartao id="mensal" titulo="MENSAL" preco={PRECOS.mensal} />
                <Cartao id="anual" titulo="ANUAL" preco={PRECOS.anual} riscado={PRECOS.anualCheio} sub={PRECOS.anualPorMes} selo="ECONOMIZE 38%" />
              </View>

              {/* assinar: por enquanto leva para os planos no site (2026-11-18); quem já é PRO vê o plano ativo */}
              {estado.pro ? (
                <View style={st.ativo}><Icone nome="verificado" tamanho={18} cor={cores.bom} /><T tam={14.5} peso="500">Seu plano PRO está ativo</T></View>
              ) : (
                <Botao
                  titulo={plano === 'anual' ? 'Assinar o anual' : 'Assinar o mensal'}
                  icone="estrela"
                  aoPressionar={() => { Linking.openURL(`${SITE}/#planos`).catch(() => avisar('Não foi possível abrir o site agora.')); }}
                  style={{ alignSelf: 'stretch', marginTop: 22 }}
                />
              )}
              <T tam={12.5} centro cor={cores.texto3} style={{ marginTop: 10 }}>Cancele quando quiser. A assinatura é feita no site do RONDO.</T>
            </ScrollView>
          </View>
        </DeslizarParaVoltar>
      </View>
    </Modal>
  );
}

const st = estilos(() => StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, alignItems: 'center' },
  coluna: { flex: 1, width: '100%', maxWidth: larguraMax, alignSelf: 'center' },
  topo: { height: 52, justifyContent: 'center', paddingHorizontal: 10 },
  fechar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao, zIndex: 1 },
  titulo: { position: 'absolute', left: 60, right: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  eixo: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  inclui: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(123,123,123,0.16)' },
  plano: { flex: 1, alignItems: 'center', paddingTop: 22, paddingBottom: 16, paddingHorizontal: 10, borderRadius: 22, borderWidth: 1, borderColor: cores.linha2, backgroundColor: cores.cartao },
  planoAtivo: { borderColor: cores.acao, borderWidth: 1.5, backgroundColor: 'rgba(103,103,103,0.14)' },
  selo: { position: 'absolute', top: -12, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: cores.acao },
  marca: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: cores.linha2, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  ativo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 22, minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: cores.linha2, backgroundColor: cores.cartao },
  marcaAtiva: { backgroundColor: cores.acao, borderColor: cores.acao },
}));
