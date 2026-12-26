/* Compartilhar um treino concluído (2026-12-26, pedido do dono): só a imagem de concluído, no perfil ou para uma pessoa (chega nas
   notificações dela). Nada é publicado sozinho: a pessoa escolhe. */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { enviarTreino, publicarPost, type Pessoa, type TreinoPost } from '../../api/social';
import { BotaoLargo } from '../../componentes/BotaoLargo';
import { ImagemConcluido } from '../../componentes/ImagemConcluido';
import { Janela } from '../../componentes/Janela';
import { Botao, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { cores } from '../../tema';
import { EscolherPessoa } from './EscolherPessoa';

export function BotoesCompartilhar({ treino }: { treino: TreinoPost }) {
  const { atualizarSocial } = useLoja();
  const [publicando, setPublicando] = useState(false);
  const [publicado, setPublicado] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [enviandoPara, setEnviandoPara] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const falhou = (e: unknown) => setAviso({ texto: e instanceof Error ? e.message : 'Não foi possível compartilhar agora. Tente de novo.', erro: true });

  const publicar = async () => {
    setPublicando(true); setAviso(null);
    try {
      await publicarPost({ texto: '', treino });
      setPublicado(true); setAviso({ texto: 'Está no seu perfil e no Feed.' });
      void atualizarSocial(true);
    } catch (e) { falhou(e); } finally { setPublicando(false); }
  };
  const mandar = async (p: Pessoa) => {
    setEnviandoPara(p.id); setAviso(null);
    try {
      await enviarTreino(p.id, treino);
      setAviso({ texto: `Enviado para ${p.nome}.` });
    } catch (e) { falhou(e); } finally { setEnviandoPara(null); setEscolhendo(false); }
  };

  return (
    <View style={st.coluna}>
      <BotaoLargo titulo={publicado ? 'Publicado' : 'Publicar no perfil'} icone={publicado ? 'ok' : undefined} carregando={publicando} desabilitado={publicado} aoPressionar={() => { void publicar(); }} />
      <Botao tipo="fantasma" titulo="Enviar para alguém" aoPressionar={() => { setAviso(null); setEscolhendo(true); }} style={{ alignSelf: 'stretch', minHeight: 52, borderRadius: 26 }} />
      <View accessibilityLiveRegion="polite" style={{ minHeight: 20 }}>
        {aviso ? <T tam={14} centro cor={aviso.erro ? cores.erro : cores.texto2} style={{ lineHeight: 20 }}>{aviso.texto}</T> : null}
      </View>
      <EscolherPessoa aberta={escolhendo} aoFechar={() => setEscolhendo(false)} titulo="Enviar treino" subtitulo="A imagem de concluído chega nas notificações da pessoa." aoEscolher={(p) => { void mandar(p); }} ocupada={enviandoPara} />
    </View>
  );
}

/* a tela de compartilhar, aberta pelo treino que já foi feito */
export function CompartilharTreino({ treino, aoFechar }: { treino: TreinoPost | null; aoFechar: () => void }) {
  return (
    <Janela aberta={!!treino} aoFechar={aoFechar} titulo="Compartilhar" centro>
      {treino ? (
        <View style={{ alignItems: 'center', gap: 32 }}>
          <ImagemConcluido treino={treino} largura={300} />
          <BotoesCompartilhar treino={treino} />
        </View>
      ) : null}
    </Janela>
  );
}

const st = StyleSheet.create({ coluna: { width: '100%', maxWidth: 340, alignSelf: 'center', gap: 10 } });
