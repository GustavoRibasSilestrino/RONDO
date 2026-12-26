/* A capa de um treino (2026-12-26, pedido do dono): uma foto da pessoa (da fototeca ou tirada na hora) ou, sem ela, uma das luzes do
   RONDO (assets/luzes/cartao-1 a 8, feitas por scripts/gerar-luzes.py). A foto sobe para a pasta da pessoa no Storage e o treino
   guarda o endereço (`foto`); a trocada é apagada pelo servidor.
   - ImagemCapa: a capa desenhada, com o véu que deixa o texto branco legível sobre qualquer foto;
   - TelaCapa: escolher da fototeca, tirar foto ou voltar para a luz. */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { enviarMidia, escolherFoto, mostrarSemBaixar, removerMidia, uriNaMemoria } from '../lib/midia';
import { cores, estilos } from '../tema';
import { Icone, type NomeIcone } from './Icone';
import { Janela } from './Janela';
import { T } from './Ui';

const LUZES = [
  require('../../assets/luzes/cartao-1.webp'), require('../../assets/luzes/cartao-2.webp'), require('../../assets/luzes/cartao-3.webp'), require('../../assets/luzes/cartao-4.webp'),
  require('../../assets/luzes/cartao-5.webp'), require('../../assets/luzes/cartao-6.webp'), require('../../assets/luzes/cartao-7.webp'), require('../../assets/luzes/cartao-8.webp'),
];
/* no computador não há "tirar foto": o navegador abriria a pasta de arquivos do mesmo jeito */
const temCamera = () => Platform.OS !== 'web' || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);

export function ImagemCapa({ foto, luz }: { foto?: string; luz: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={foto ? { uri: uriNaMemoria(foto) ?? foto } : LUZES[luz % LUZES.length]} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} />
      {foto ? <LinearGradient colors={['rgba(0,0,0,0.68)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.6)']} locations={[0, 0.3, 0.6, 1]} style={StyleSheet.absoluteFill} /> : null}
    </View>
  );
}

type Props = { aberta: boolean; aoFechar: () => void; nome: string; foto?: string; luz: number; aoMudar: (foto: string | undefined) => void };

export function TelaCapa({ aberta, aoFechar, nome, foto, luz, aoMudar }: Props) {
  const [enviando, setEnviando] = useState<{ previa: string | null } | null>(null);
  const [erro, setErro] = useState('');
  const escolher = async (origem: 'galeria' | 'camera') => {
    if (enviando) return;
    setErro('');
    let local: string | null = null;
    try {
      const m = await escolherFoto(origem, [16, 10]);
      if (!m) return;
      local = m.id;
      setEnviando({ previa: uriNaMemoria(m.id) });
      const url = (await enviarMidia(m)).url;
      if (!url) throw new Error('Não foi possível enviar a foto agora. Tente de novo.');
      await mostrarSemBaixar(url, m.id);
      aoMudar(url);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível usar essa foto. Tente outra.');
    } finally {
      setEnviando(null);
      if (local) removerMidia([local]);   // depois de subir, a cópia do aparelho não precisa ficar
    }
  };
  return (
    <Janela aberta={aberta} aoFechar={aoFechar} titulo="Capa do treino">
      <View style={st.previa}>
        <ImagemCapa foto={enviando?.previa ?? foto} luz={luz} />
        <T tam={20} peso="400" cor="#ffffff" linhas={2} style={{ letterSpacing: -0.3 }}>{nome || 'Seu treino'}</T>
        {enviando ? (
          <View accessibilityLiveRegion="polite" style={st.subindo}>
            <ActivityIndicator size="small" color="#ffffff" />
            <T tam={14} cor="#ffffff">Enviando a foto</T>
          </View>
        ) : null}
      </View>
      {erro ? <View accessibilityRole="alert"><T tam={14} cor={cores.erro} style={{ marginTop: 14, lineHeight: 20 }}>{erro}</T></View> : null}
      <View style={{ marginTop: 22 }}>
        <Opcao icone="imagem" titulo="Escolher da fototeca" parada={!!enviando} aoPressionar={() => { void escolher('galeria'); }} />
        {temCamera() ? <Opcao icone="camera" titulo="Tirar uma foto" divisa parada={!!enviando} aoPressionar={() => { void escolher('camera'); }} /> : null}
        {foto ? <Opcao icone="sol" titulo="Voltar para a luz do RONDO" divisa parada={!!enviando} aoPressionar={() => { setErro(''); aoMudar(undefined); }} /> : null}
      </View>
    </Janela>
  );
}

function Opcao({ icone, titulo, divisa, parada, aoPressionar }: { icone: NomeIcone; titulo: string; divisa?: boolean; parada: boolean; aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: parada }} disabled={parada} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.opcao, divisa && st.divisa, (pressed || hovered) && { opacity: 0.7 }, parada && { opacity: 0.45 }]}>
      <Icone nome={icone} tamanho={21} cor={cores.texto} />
      <T tam={16} style={{ flex: 1 }}>{titulo}</T>
      <Icone nome="setaDireita" tamanho={17} cor={cores.texto3} />
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  previa: { height: 220, borderRadius: 26, overflow: 'hidden', padding: 20, justifyContent: 'space-between' },
  subindo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 62 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
}));
