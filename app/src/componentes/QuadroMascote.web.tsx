/* O quadro das páginas do mascote em 3D no navegador: uma página de public/ (personagem.html ou foto.html) num iframe do mesmo
   site. A página fala com o app por postMessage (`aoAviso`) e o app muda o mascote por `comando`, sem recarregar. */
import React, { useEffect, useRef } from 'react';
import type { AvisoMascote, PropsQuadro } from './QuadroMascote';

export type { AvisoMascote, PropsQuadro };

export function QuadroMascote({ pagina, titulo, comando, camera, aoAviso }: PropsQuadro) {
  const quadro = useRef<HTMLIFrameElement>(null);
  const texto = comando ? JSON.stringify(comando) : '';
  const mandar = () => { if (texto) quadro.current?.contentWindow?.postMessage({ paraMascote3d: JSON.parse(texto) }, window.location.origin); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(mandar, [texto]);
  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== quadro.current?.contentWindow) return;
      const msg = (e.data as { mascote3d?: AvisoMascote } | null)?.mascote3d;
      if (!msg?.tipo) return;
      if (msg.tipo === 'pronto') mandar();   // o que mudou enquanto a página carregava
      aoAviso(msg);
    };
    window.addEventListener('message', ouvir);
    return () => window.removeEventListener('message', ouvir);
  });
  return (
    <iframe
      ref={quadro}
      src={`${__DEV__ ? '' : '/app'}${pagina}`}   // publicado, o app (e os arquivos de public/) fica em /app; no servidor local, na raiz
      title={titulo}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, background: camera ? '#070707' : 'transparent', display: 'block', colorScheme: 'dark' }}
      allow={camera ? 'camera; fullscreen' : ''}
    />
  );
}
