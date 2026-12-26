/* O alto fixo do app no celular. Desde 2026-12-26 (pedido do dono) não há mais a barra verde com o nome da aba:
   - no FEED, uma barra TRANSPARENTE: o nome RONDO no meio e as funções em volta dele. À esquerda, a chama da sequência e o sino das
     notificações; à direita, o ícone do tema (sol/lua) e a busca de pessoas;
   - nas telas de dentro (notificações, Hoje, Evolução, Missões, Diário), só a sua foto no canto direito (TopoInterno), com a seta de
     voltar à esquerda (BotaoVoltar);
   - nas outras abas, nada fixo: a foto e as funções fazem parte da tela (TopoAba.tsx).
   Parado no topo, o fundo é todo transparente. Quando a tela rola, o que sobe se desfaz na cor do fundo (Esmaecer), para o texto de
   baixo não se misturar com os botões. */
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRolada } from '../lib/rolagem';
import { CENA, cores, estilos, larguraMax } from '../tema';
import { BotaoTema } from './BotaoTema';
import { Icone } from './Icone';
import { NomeMarca } from './Marca';
import { SeloSequencia } from './SeloSequencia';
import { FotoTopo } from './TopoAba';
import { T } from './Ui';

export const ALTURA_CABECALHO = 56;

type Toque = { hovered?: boolean; pressed: boolean };

/* o que passa por baixo do alto some aos poucos na cor do fundo, só com a tela rolada */
function Esmaecer() {
  const rolada = useRolada();
  if (!rolada) return null;
  const cor = CENA.degrade[0];
  return <LinearGradient pointerEvents="none" colors={[cor, `${cor}e6`, `${cor}00`]} locations={[0, 0.62, 1]} style={st.esmaecer} />;
}

type Props = { aoBuscar: () => void; naoLidas: number; aoAbrirNotificacoes: () => void };

export function CabecalhoApp({ aoBuscar, naoLidas, aoAbrirNotificacoes }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[st.fundo, { paddingTop: insets.top, height: insets.top + ALTURA_CABECALHO }]}>
      <Esmaecer />
      <View pointerEvents="box-none" style={st.linha}>
        <View style={st.esquerda}>
          <SeloSequencia />
          <Pressable
            accessibilityRole="button" accessibilityLabel={naoLidas > 0 ? `Notificações: ${naoLidas} novas` : 'Notificações'}
            onPress={aoAbrirNotificacoes} style={({ hovered, pressed }: Toque) => [st.botao, (hovered || pressed) && st.botaoSobre]}
          >
            <Icone nome="sino" tamanho={23} cor={cores.texto} />
            {naoLidas > 0 ? <View style={st.selo}><T tam={10.5} peso="500" cor="#ffffff">{naoLidas > 9 ? '9+' : String(naoLidas)}</T></View> : null}
          </Pressable>
        </View>
        {/* o nome fica no centro exato da tela, seja qual for a largura dos lados */}
        <View pointerEvents="none" style={st.nome}><NomeMarca altura={19} cor={cores.texto} /></View>
        <View style={st.direita}>
          <BotaoTema tamanho={38} />
          <Pressable accessibilityRole="button" accessibilityLabel="Buscar pessoas" onPress={aoBuscar} style={({ hovered, pressed }: Toque) => [st.botao, (hovered || pressed) && st.botaoSobre]}>
            <Icone nome="busca" tamanho={23} cor={cores.texto} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/* o alto das telas de dentro: só a sua foto, no canto direito */
export function TopoInterno({ aoPerfil }: { aoPerfil: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[st.fundo, { paddingTop: insets.top, height: insets.top + ALTURA_CABECALHO }]}>
      <Esmaecer />
      <View pointerEvents="box-none" style={[st.linha, { alignItems: 'flex-end', paddingRight: 20 }]}><FotoTopo aoPressionar={aoPerfil} /></View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  fundo: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 14 },   // abaixo da seta de voltar (BotaoVoltar, 15)
  esmaecer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: -26 },
  linha: { width: '100%', maxWidth: larguraMax, height: ALTURA_CABECALHO, justifyContent: 'center' },
  esquerda: { position: 'absolute', left: 12, flexDirection: 'row', alignItems: 'center', zIndex: 1 },
  nome: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  direita: { position: 'absolute', right: 10, flexDirection: 'row', alignItems: 'center', gap: 2, zIndex: 1 },
  botao: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  botaoSobre: { backgroundColor: cores.cartao2 },
  selo: { position: 'absolute', top: 3, right: 1, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueForte },
}));
