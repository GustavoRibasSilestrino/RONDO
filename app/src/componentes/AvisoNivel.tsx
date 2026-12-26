/* O aviso de nível novo: aparece quando a conta sobe de nível, em tela inteira sobre a aba (o vidro preto de FundoVidro.tsx), com o
   número grande e fino e o que ele liberou. Se houver uma janela aberta (o resumo do treino que acabou de dar o nível), espera ela
   fechar; por isso não usa a Janela, que se contaria como aberta. */
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLoja } from '../estado/loja';
import { BENEFICIOS } from '../lib/beneficios';
import { useJanelasAbertas } from '../lib/janelas';
import { nivelDe, xpTotal } from '../lib/nivel';
import { adicionar } from '../lib/notificacoes';
import { cores, estilos } from '../tema';
import { BotaoLargo } from './BotaoLargo';
import { FundoVidro } from './FundoVidro';
import { T } from './Ui';

export function AvisoNivel() {
  const { estado, pronto, commit } = useLoja();
  const insets = useSafeAreaInsets();
  const janelas = useJanelasAbertas();
  const nivel = nivelDe(xpTotal(estado));
  const [mostrar, setMostrar] = useState<{ de: number; para: number } | null>(null);

  useEffect(() => {
    if (!pronto || !estado.usuario || mostrar) return;
    if (estado.nivelAvisado === null || nivel < estado.nivelAvisado) { commit((e) => { e.nivelAvisado = nivel; }); return; }   // a primeira leitura não comemora
    if (nivel > estado.nivelAvisado) setMostrar({ de: estado.nivelAvisado, para: nivel });
  }, [pronto, estado.usuario, estado.nivelAvisado, nivel, mostrar, commit]);

  if (!mostrar || janelas > 0) return null;

  const ganhos = BENEFICIOS.filter((b) => b.nivel > mostrar.de && b.nivel <= mostrar.para);
  const vistos = ganhos.slice(-3);   // se subiu vários níveis de uma vez, mostra os três últimos
  const resto = ganhos.length - vistos.length;

  const fechar = () => {
    const para = mostrar.para;
    commit((e) => {
      e.nivelAvisado = para;
      adicionar(e, { tipo: 'nivel', texto: `Você chegou ao nível ${para}.${ganhos.length ? ` ${ganhos[ganhos.length - 1].texto}.` : ''}` });
    });
    setMostrar(null);
  };

  return (
    <View style={st.tela} accessibilityViewIsModal>
      <FundoVidro />
      <ScrollView contentContainerStyle={[st.miolo, { paddingTop: insets.top + 32 }]} showsVerticalScrollIndicator={false}>
        <T tam={17} centro cor={cores.texto2}>Você subiu de nível</T>
        <T tam={148} peso="200" centro style={{ lineHeight: 168 }}>{mostrar.para}</T>
        {vistos.length ? <T tam={16} centro cor={cores.texto2} style={{ marginTop: 8 }}>{vistos.length === 1 ? 'Agora você tem' : 'Agora você tem também'}</T> : null}
        <View style={{ marginTop: 14, alignSelf: 'stretch' }}>
          {vistos.map((b, i) => <T key={b.nivel} tam={17} centro style={[st.ganho, i > 0 && st.divisa]}>{b.texto}</T>)}
          {resto > 0 ? <T tam={14} centro cor={cores.texto2} style={{ marginTop: 10, lineHeight: 20 }}>e mais {resto} {resto === 1 ? 'benefício' : 'benefícios'} em Perfil, Benefícios por nível</T> : null}
        </View>
      </ScrollView>
      <View style={[st.pe, { paddingBottom: Math.max(insets.bottom, 12) + 20 }]}><BotaoLargo titulo="Continuar" aoPressionar={fechar} /></View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  tela: { ...StyleSheet.absoluteFill, zIndex: 2500 },
  miolo: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 28, paddingBottom: 24 },
  ganho: { paddingVertical: 16, lineHeight: 25 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
  pe: { width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 28, paddingTop: 12 },
}));
