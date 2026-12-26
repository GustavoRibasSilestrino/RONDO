/* A seta redonda de voltar, no alto à esquerda, na linha da sua foto (TopoInterno, em CabecalhoApp.tsx). Aparece nas telas que se
   abrem por dentro (Hoje, Evolução, Missões, Diário e Notificações), que não têm uma aba própria para voltar. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayoutLargo } from '../lib/largura';
import { cores, estilos, larguraMax } from '../tema';
import { Icone } from './Icone';
import { Vidro } from './Vidro';

export function BotaoVoltar({ rotulo, aoPressionar }: { rotulo: string; aoPressionar: () => void }) {
  const insets = useSafeAreaInsets();
  const { largo } = useLayoutLargo();
  return (
    <View pointerEvents="box-none" style={[st.faixa, { top: insets.top + (largo ? 16 : 7) }]}>
      <View pointerEvents="box-none" style={st.coluna}>
        <Vidro interativo style={st.botao}>
          <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoPressionar} hitSlop={6} style={({ pressed }) => [st.toque, pressed && { opacity: 0.8 }]}>
            <Icone nome="voltar" tamanho={20} cor={cores.texto} />
          </Pressable>
        </Vidro>
      </View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  faixa: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 15 },
  coluna: { width: '100%', maxWidth: larguraMax, paddingLeft: 16 },
  botao: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden', backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha2 },
  toque: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
