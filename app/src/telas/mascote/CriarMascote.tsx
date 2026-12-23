/* A criação do mascote (pedido do dono, 2026-12-22): a pessoa vê o mascote em 3D, escolhe homem ou mulher (a mulher ainda não
   existe) e dá um nome para ele. Uma tela só, com o "Agora não" sempre à mão. Quem abre pela primeira vez vê no fim o convite
   para o provador; quem veio da câmera ou do perfil segue direto para onde ia. */
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampoFlutuante } from '../../componentes/CampoFlutuante';
import { PalcoMascote } from '../../componentes/PalcoMascote';
import { EscuroContexto, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { criarPersonagem, erroDoNome, NOME_MAX } from '../../lib/personagem';
import { PECAS_INICIAIS } from '../../lib/roupas';
import { BotaoReto, CORES, foco, FundoPalco, PALCO } from './base';

export function CriarMascote({ aberto, aoFechar, aoCriar, aoProvador }: {
  aberto: boolean; aoFechar: () => void;
  aoCriar?: () => void;       // criado: segue para onde a pessoa ia
  aoProvador?: () => void;    // na primeira vez: mostra "está pronto" com o caminho para o provador
}) {
  const { estado, commit } = useLoja();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largo = width >= 900;
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [pronto, setPronto] = useState(false);
  useEffect(() => { if (aberto) { setNome(''); setErro(''); setPronto(false); } }, [aberto]);

  const criar = () => {
    const e = erroDoNome(nome);
    setErro(e);
    if (e) return;
    commit((s) => { if (!s.personagem) s.personagem = criarPersonagem(nome); });
    if (aoProvador) setPronto(true); else { aoCriar?.(); }
  };
  const nomeFinal = estado.personagem?.nome ?? nome;

  const titulos = (
    <View style={largo ? { gap: 8, marginBottom: 12 } : { gap: 6, paddingHorizontal: 24 }}>
      <T tam={largo ? 30 : 23} peso="500" centro={!largo} style={{ lineHeight: largo ? 38 : 30 }}>{pronto ? `${nomeFinal} está pronto` : 'Crie o seu personal'}</T>
      <T tam={14.5} cor={CORES.texto2} centro={!largo} style={{ lineHeight: 22 }}>
        {pronto ? 'Ele fica no seu perfil, na aba do cabide. É lá que você troca as roupas.' : 'Ele usa as roupas que você ganhar e sai nas suas fotos.'}
      </T>
    </View>
  );

  return (
    <Modal visible={aberto} animationType="fade" onRequestClose={aoFechar} statusBarTranslucent>
      <EscuroContexto.Provider value>
        <View style={{ flex: 1, backgroundColor: PALCO.fundo }}>
          <FundoPalco />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[{ flex: 1, paddingTop: insets.top }, largo && st.lado]}>
            {largo ? null : (
              <View style={st.topo}>
                {pronto ? null : <Depois aoPressionar={aoFechar} />}
              </View>
            )}
            {largo ? null : titulos}
            <PalcoMascote pecas={PECAS_INICIAIS} topo={8} base={8} style={{ flex: 1, minHeight: 120 }} />
            <View style={[st.painel, largo ? st.painelLado : { paddingBottom: insets.bottom + 20 }]}>
              {largo ? titulos : null}
              {pronto ? (
                <>
                  <BotaoReto tipo="cheio" icone="cabide" titulo="Abrir o provador" aoPressionar={() => { aoFechar(); aoProvador?.(); }} />
                  <BotaoReto titulo="Fechar" aoPressionar={aoFechar} />
                </>
              ) : (
                <>
                  <View accessibilityRole="radiogroup" accessibilityLabel="Corpo do personal" style={st.corpos}>
                    <View accessible accessibilityRole="radio" accessibilityState={{ checked: true }} accessibilityLabel="Homem" style={[st.corpo, st.corpoAtivo]}>
                      <T tam={14.5} peso="500" cor="#111111">Homem</T>
                    </View>
                    <View accessible accessibilityRole="radio" accessibilityState={{ checked: false, disabled: true }} accessibilityLabel="Mulher, em breve" style={st.corpo}>
                      <T tam={14.5} cor={CORES.texto3}>Mulher, em breve</T>
                    </View>
                  </View>
                  <CampoFlutuante
                    rotulo="Nome do personal" value={nome} maxLength={NOME_MAX} erro={erro || undefined} autoCapitalize="words" autoCorrect={false} returnKeyType="done"
                    onChangeText={(t) => { setNome(t); if (erro) setErro(erroDoNome(t)); }} onSubmitEditing={criar}
                  />
                  <BotaoReto tipo="cheio" titulo="Criar personal" aoPressionar={criar} />
                  {largo ? <View style={{ alignItems: 'center' }}><Depois aoPressionar={aoFechar} /></View> : null}
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </EscuroContexto.Provider>
    </Modal>
  );
}

function Depois({ aoPressionar }: { aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={aoPressionar} hitSlop={6} style={(e) => [st.depois, e.pressed && { opacity: 0.6 }, foco(e)]}>
      <T tam={14.5} peso="400" cor={CORES.texto2}>Agora não</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  topo: { minHeight: 52, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 12 },
  depois: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  painel: { gap: 12, paddingHorizontal: 20, paddingTop: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  lado: { flexDirection: 'row', alignItems: 'stretch' },
  painelLado: { width: 460, maxWidth: 460, alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 48, paddingBottom: 12, backgroundColor: 'rgba(0,0,0,0.34)' },
  corpos: { flexDirection: 'row', backgroundColor: PALCO.cartao, padding: 4, gap: 4 },
  corpo: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  corpoAtivo: { backgroundColor: '#f2f2f2' },
});
