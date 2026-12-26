/* O botão principal das janelas do meio e dos painéis (2026-12-26): uma pílula verde alta, para o polegar, no verde dos botões do
   app (branco sobre ele: 5:1). Ao lado dele costuma ficar um resumo (os exercícios, a entrada do clube), como num app de reservas.
   O `Botao` (Ui.tsx) continua sendo o do dia a dia, mais baixo. */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { cores, estilos, VERDE } from '../tema';
import { Icone, type NomeIcone } from './Icone';
import { T } from './Ui';

type Props = {
  titulo: string; aoPressionar: () => void; icone?: NomeIcone;
  carregando?: boolean; desabilitado?: boolean; style?: StyleProp<ViewStyle>;
};

export function BotaoLargo({ titulo, aoPressionar, icone, carregando, desabilitado, style }: Props) {
  const parado = !!carregando || !!desabilitado;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ disabled: parado, busy: !!carregando }} disabled={parado} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.botao, hovered && { backgroundColor: VERDE.sobre }, pressed && { backgroundColor: VERDE.toque }, desabilitado && { opacity: 0.45 }, style]}
    >
      {carregando ? <ActivityIndicator size="small" color="#ffffff" /> : icone ? <View><Icone nome={icone} tamanho={18} cor="#ffffff" espessura={2} /></View> : null}
      <T tam={15.5} peso="500" cor="#ffffff" linhas={1}>{titulo}</T>
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  botao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, paddingHorizontal: 22, borderRadius: 26, backgroundColor: cores.acao },
}));
