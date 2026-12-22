/* A câmera com o mascote (pedido do dono, 2026-12-22): abre pela publicação, pelo perfil ou pelo provador. A câmera, o mascote em
   3D e a montagem da foto ficam em public/foto.html; aqui o app pede a permissão, abre a página em tela cheia e guarda a foto
   pronta. Quem ainda não tem mascote cria um antes, e a câmera abre em seguida.
   As poses entram pela página (POSES, em public/mascote3d.js): o seletor aparece sozinho quando houver mais de uma. */
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { QuadroMascote, type AvisoMascote } from '../../componentes/QuadroMascote';
import { EscuroContexto, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { guardarFotoPronta } from '../../lib/midia';
import { lookAtual, vestidas } from '../../lib/personagem';
import type { Midia } from '../../tipos';
import { BotaoReto } from './base';
import { CriarMascote } from './CriarMascote';

export function FotoComMascote({ aberta, aoFechar, aoUsar }: { aberta: boolean; aoFechar: () => void; aoUsar: (m: Midia) => void }) {
  const { estado } = useLoja();
  const p = estado.personagem;
  const [liberada, setLiberada] = useState(Platform.OS === 'web');   // no navegador quem pergunta é a própria página
  const [erro, setErro] = useState('');
  const [vez, setVez] = useState(0);
  const [criou, setCriou] = useState(false);   // acabou de criar: espera aquela tela fechar antes de abrir a câmera (no iPhone, as duas juntas travam)
  const comMascote = aberta && !!p && !criou;

  useEffect(() => {
    if (!comMascote) return;
    setErro('');
    if (Platform.OS === 'web') return;
    let vivo = true;
    /* recusada, a página abre do mesmo jeito: ela explica como liberar e oferece uma foto da galeria */
    ImagePicker.requestCameraPermissionsAsync().catch(() => null).finally(() => { if (vivo) setLiberada(true); });
    return () => { vivo = false; setLiberada(false); };
  }, [comMascote]);

  const aoAviso = async (msg: AvisoMascote) => {
    if (msg.tipo === 'fechar') aoFechar();
    if (msg.tipo === 'ajustes') Linking.openSettings().catch(() => {});
    if (msg.tipo === 'erro') setErro('A câmera do mascote não abriu. Confira a internet e tente de novo.');
    if (msg.tipo === 'foto') {
      try { aoUsar(await guardarFotoPronta(msg.uri, msg.largura, msg.altura)); } catch { setErro('Não foi possível guardar a foto. Tente de novo.'); }
    }
  };

  if (aberta && !p) return <CriarMascote aberto aoFechar={aoFechar} aoCriar={() => { setCriou(true); setTimeout(() => setCriou(false), 650); }} />;   // criado o mascote, `p` existe e a câmera abre
  if (!p) return null;
  const pagina = `/foto.html?corpo=${p.corpo}&pecas=${vestidas(lookAtual(p)).join(',')}`;
  return (
    <Modal visible={comMascote} animationType="fade" onRequestClose={aoFechar} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#070707' }}>
        {liberada && !erro ? <QuadroMascote key={vez} pagina={pagina} titulo={`Câmera com ${p.nome}`} camera comando={{ nome: p.nome }} aoAviso={(m) => { void aoAviso(m); }} /> : null}
        {erro ? (
          <EscuroContexto.Provider value>
            <View style={st.erro}>
              <T tam={16} centro style={{ lineHeight: 24 }}>{erro}</T>
              <BotaoReto tipo="cheio" titulo="Tentar de novo" aoPressionar={() => { setErro(''); setVez((n) => n + 1); }} style={{ alignSelf: 'stretch' }} />
              <BotaoReto titulo="Fechar" aoPressionar={aoFechar} style={{ alignSelf: 'stretch' }} />
            </View>
          </EscuroContexto.Provider>
        ) : null}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({ erro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, width: '100%', maxWidth: 420, alignSelf: 'center' } });
