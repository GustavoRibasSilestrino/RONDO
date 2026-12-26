/* A imagem do treino concluído (2026-12-26, pedido do dono: "somente uma imagenzinha de concluído, algo mais clean"): um horizonte de
   luz verde, o visto, o nome do treino e o tempo. É o que aparece na publicação, na notificação de quem recebeu e ao compartilhar. */
import React from 'react';
import { Image, View } from 'react-native';
import type { TreinoPost } from '../api/social';
import { Icone } from './Icone';
import { T } from './Ui';

const FUNDO = require('../../assets/luzes/concluido.webp');

export function ImagemConcluido({ treino, largura = 272 }: { treino: TreinoPost; largura?: number }) {
  const k = largura / 272;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Treino concluído: ${treino.nome}, ${treino.minutos} ${treino.minutos === 1 ? 'minuto' : 'minutos'}`} style={{ width: largura, height: Math.round(largura * 0.63), borderRadius: 20 * Math.min(1, k + 0.15), overflow: 'hidden', backgroundColor: '#07110b' }}>
      <Image source={FUNDO} resizeMode="cover" accessibilityIgnoresInvertColors style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <View style={{ flex: 1, padding: 16 * k, justifyContent: 'space-between' }}>
        <View style={{ width: 34 * k, height: 34 * k, borderRadius: 17 * k, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(255,255,255,0.1)' }}>
          <Icone nome="ok" tamanho={Math.round(18 * k)} cor="#ffffff" espessura={2.2} />
        </View>
        <View>
          <T tam={Math.max(12, Math.round(20 * k))} peso="400" cor="#ffffff" linhas={1} style={{ letterSpacing: -0.3 }}>Treino concluído</T>
          <T tam={Math.max(11, Math.round(13 * k))} cor="rgba(255,255,255,0.88)" linhas={1} style={{ marginTop: 2 }}>{treino.nome} · {treino.minutos} min</T>
        </View>
      </View>
    </View>
  );
}
