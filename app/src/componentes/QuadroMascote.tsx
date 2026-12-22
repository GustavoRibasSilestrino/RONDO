/* O quadro das páginas do mascote em 3D no celular: uma WebView com uma página de public/ (personagem.html ou foto.html; o three.js
   roda nela). A página fala com o app por mensagens (`aoAviso`) e o app muda o mascote por `comando`, sem recarregar. Só o
   próprio site do RONDO abre aqui dentro. */
import React, { useEffect, useRef } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { SITE } from '../telas/Login';

export type AvisoMascote = { tipo: 'pronto' | 'erro' | 'fechar' | 'ajustes' } | { tipo: 'foto'; uri: string; largura: number; altura: number };
export type PropsQuadro = { pagina: string; titulo: string; comando?: object; camera?: boolean; aoAviso: (msg: AvisoMascote) => void };

export function QuadroMascote({ pagina, comando, camera, aoAviso }: PropsQuadro) {
  const quadro = useRef<React.ElementRef<typeof WebView>>(null);
  const texto = comando ? JSON.stringify(comando) : '';
  const mandar = () => { if (texto) quadro.current?.injectJavaScript(`window.receberDoApp && window.receberDoApp(${texto}); true;`); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(mandar, [texto]);
  return (
    <WebView
      ref={quadro}
      source={{ uri: `${SITE}/app${pagina}` }}   // o app web (e os arquivos de public/) fica em /app no site
      style={[st.quadro, camera && st.preto]}
      containerStyle={[st.quadro, camera && st.preto]}
      originWhitelist={[SITE]}
      javaScriptEnabled
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setBuiltInZoomControls={false}
      /* a câmera: com a permissão do app já concedida, a WebView repassa sem perguntar de novo */
      mediaCapturePermissionGrantType="grant"
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      onMessage={(e) => {
        let msg: AvisoMascote | null = null;
        try { msg = JSON.parse(e.nativeEvent.data) as AvisoMascote; } catch { /* não é uma mensagem nossa */ }
        if (!msg?.tipo) return;
        if (msg.tipo === 'pronto') mandar();   // o que mudou enquanto a página carregava
        aoAviso(msg);
      }}
      onError={() => aoAviso({ tipo: 'erro' })}
      onHttpError={() => aoAviso({ tipo: 'erro' })}
      onShouldStartLoadWithRequest={(r) => {
        let doSite = false;
        try { doSite = new URL(r.url).origin === new URL(SITE).origin; } catch { /* endereço inválido */ }
        if (doSite || r.url.startsWith('about:') || r.url.startsWith('blob:')) return true;
        Linking.openURL(r.url).catch(() => {});
        return false;
      }}
    />
  );
}

const st = StyleSheet.create({ quadro: { flex: 1, backgroundColor: 'transparent' }, preto: { backgroundColor: '#070707' } });
