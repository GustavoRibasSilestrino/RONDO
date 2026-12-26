/* Uma pergunta de sim ou não, em tela inteira sobre a aba (Janela, `centro`; 2026-12-26, pedido do dono): a pergunta grande e fina no
   meio, o que vai acontecer embaixo, e os dois botões lado a lado. O que desfaz ou apaga nunca é o botão mais forte. */
import React from 'react';
import { View } from 'react-native';
import { cores } from '../tema';
import { Janela } from './Janela';
import { Botao, T } from './Ui';

type Props = {
  aberta: boolean; aoFechar: () => void; titulo: string; pergunta: string; frase: string;
  ficar: string; confirmar: string; aoConfirmar: () => void; carregando?: boolean;
};

export function Confirmacao({ aberta, aoFechar, titulo, pergunta, frase, ficar, confirmar, aoConfirmar, carregando }: Props) {
  return (
    <Janela aberta={aberta} aoFechar={aoFechar} titulo={titulo} centro>
      <View style={{ maxWidth: 360, width: '100%', alignSelf: 'center' }}>
        <T tam={30} peso="200" centro style={{ lineHeight: 38 }}>{pergunta}</T>
        <T tam={15} centro cor={cores.texto2} style={{ marginTop: 14, lineHeight: 23 }}>{frase}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 34 }}>
          <Botao tipo="perigo" titulo={confirmar} carregando={carregando} aoPressionar={aoConfirmar} style={{ flex: 1 }} />
          <Botao titulo={ficar} aoPressionar={aoFechar} style={{ flex: 1 }} />
        </View>
      </View>
    </Janela>
  );
}
