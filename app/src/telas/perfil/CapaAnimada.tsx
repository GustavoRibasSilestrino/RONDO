/* A capa do perfil em VÍDEO (2026-12-04): um vídeo curto que fica repetindo sem som, como um GIF. Existe porque, no iPhone, os
   "GIFs" da galeria quase sempre são vídeos (lib/midia.ts, escolherGifCapa). Cobre a faixa da capa como a foto (corta as sobras),
   não tem controles e não recebe toque.
   No navegador é a etiqueta <video> do próprio navegador: sem som e "playsInline" são o que o Safari do iPhone exige para tocar
   sozinho (o "muted" precisa ser posto direto no elemento, porque o React não o escreve como atributo). No modo de pouca
   bateria o iPhone não toca vídeo sozinho: fica o primeiro quadro, parado.
   No celular (app instalado) é o expo-video, misturado com o som de fora: não pausa a música de quem está treinando. */
import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';

/* o endereço é de um vídeo? (pela extensão com que o arquivo foi guardado) */
export const ehVideo = (url: string): boolean => /\.(mp4|mov|m4v|webm)($|[?#])/i.test(url);

type ElementoVideo = { muted: boolean; defaultMuted: boolean; play?: () => Promise<void> | void };

function NoNavegador({ uri }: { uri: string }) {
  const ligar = (el: ElementoVideo | null) => {
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    try { const p = el.play?.(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* o navegador não deixou tocar: fica o primeiro quadro */ }
  };
  return React.createElement('video', {
    ref: ligar, src: uri, autoPlay: true, loop: true, muted: true, playsInline: true, preload: 'auto',
    disablePictureInPicture: true, disableRemotePlayback: true, 'aria-label': 'Capa do perfil',
    style: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' },
  });
}

function NoCelular({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls={false} contentFit="cover" pointerEvents="none" accessibilityLabel="Capa do perfil" />;
}

export function CapaAnimada({ uri }: { uri: string }) {
  return Platform.OS === 'web' ? <NoNavegador uri={uri} /> : <NoCelular uri={uri} />;
}
