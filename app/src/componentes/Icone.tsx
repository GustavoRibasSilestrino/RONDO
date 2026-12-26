/* Ícones de traço fino (24x24). */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ChamaJoia } from './ChamaJoia';

type Primitiva =
  | { t: 'p'; d: string; cheio?: boolean }
  | { t: 'c'; cx: number; cy: number; r: number }
  | { t: 'r'; x: number; y: number; w: number; h: number; rx?: number };

const p = (d: string, cheio?: boolean): Primitiva => ({ t: 'p', d, cheio });
const c = (cx: number, cy: number, r: number): Primitiva => ({ t: 'c', cx, cy, r });
const r = (x: number, y: number, w: number, h: number, rx?: number): Primitiva => ({ t: 'r', x, y, w, h, rx });

const ICONES = {
  hoje: [p('M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z')],
  treino: [p('M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11')],
  dieta: [p('M5 19c0-9 5-14 15-14 0 10-5 15-14 15'), p('M5 19c3-5 6-7 10-9')],
  evolucao: [p('M4 20V10M10 20V4M16 20v-7M22 20H2')],
  social: [c(9, 8, 3.5), p('M2.5 20a6.5 6.5 0 0 1 13 0'), p('M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3.5 2.7 3.5 5.5')],
  recado: [r(9, 3, 6, 11, 3), p('M5 11a7 7 0 0 0 14 0M12 18v3')],
  perfil: [c(12, 8, 4), p('M4 21a8 8 0 0 1 16 0')],
  chama: [p('M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5C9 10 10 10.5 11 10c0-3 1-5 1-7Z')],
  ok: [p('m5 12.5 4.5 4.5L19 7.5')],
  mais: [p('M12 5v14M5 12h14')],
  menos: [p('M5 12h14')],
  fechar: [p('M6 6l12 12M18 6 6 18')],
  lixo: [p('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')],
  olho: [p('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z'), c(12, 12, 3)],
  seta: [p('m6 9 6 6 6-6')],
  coracao: [p('M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z')],
  tocar: [p('M7 5v14l12-7z')],
  parar: [r(6, 6, 12, 12, 2)],
  cadeado: [r(5, 11, 14, 9, 2), p('M8 11V8a4 4 0 0 1 8 0v3')],
  gota: [p('M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z')],
  relogio: [c(12, 13, 8), p('M12 9v4l3 2M9 3h6')],
  camera: [p('M4 8h3l2-3h6l2 3h3v11H4z'), c(12, 13, 3.5)],
  sair: [p('M10 4H5v16h5M15 8l4 4-4 4M19 12H9')],
  email: [r(3, 5, 18, 14, 3), p('m3.5 8 8.5 6 8.5-6')],
  olhoFechado: [p('M17.9 17.9A10.1 10.1 0 0 1 12 20c-7 0-10-8-10-8a17 17 0 0 1 4.9-5.9M9.9 4.3A9 9 0 0 1 12 4c7 0 10 8 10 8a17 17 0 0 1-2.1 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2'), p('M3 3l18 18')],
  alerta: [c(12, 12, 9), p('M12 7.5v5M12 16.3h.01')],
  setaDireita: [p('M5 12h14M13 6l6 6-6 6')],
  voltar: [p('M15 5 8 12l7 7')],
  imagem: [r(3, 4, 18, 16, 3.5), c(8.5, 9.5, 1.8), p('m21 16-5-5L7 20')],
  video: [r(3, 6, 13, 12, 3), p('m16 10.5 5-3v9l-5-3z')],
  enviar: [p('M21 3 10.5 13.5'), p('M21 3l-6.5 18-4-7.5L3 9.5z')],
  comentario: [p('M20 12a8 8 0 0 1-11.5 7.2L4 20l1-4.2A8 8 0 1 1 20 12z')],
  busca: [c(11, 11, 6.5), p('m20 20-4.2-4.2')],
  compartilhar: [p('M12 15V4M8 8l4-4 4 4'), p('M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7')],
  pontos: [c(5, 12, 1.2), c(12, 12, 1.2), c(19, 12, 1.2)],
  convidar: [c(9, 8, 3.5), p('M2.5 20a6.5 6.5 0 0 1 13 0'), p('M19 8v6M16 11h6')],
  medalha: [c(12, 9, 5.5), p('M8.5 13.5 7 21l5-2.6 5 2.6-1.5-7.5')],
  /* o cabide: o provador, onde a pessoa troca as roupas do personagem (2026-12-22) */
  cabide: [p('M12 9.6V8.4c0-.7.5-1.1 1.1-1.5.8-.5 1.4-1.1 1.4-2.1A2.5 2.5 0 0 0 12 2.3a2.5 2.5 0 0 0-2.5 2.5'), p('M12 9.6 2.9 16.1c-1.2.9-.6 2.7.9 2.7h16.4c1.5 0 2.1-1.8.9-2.7L12 9.6Z')],
  /* os tipos de roupa, nos lugares das peças que ainda não chegaram */
  bone: [p('M3 15.2v-1.7a6.9 6.9 0 0 1 13.8 0v1.7'), p('M3 15.2h13.8c2.7 0 4.6 1 5 2.8-1.6-.7-3.3-.9-5-.9H4.7A1.7 1.7 0 0 1 3 15.2z'), p('M9.9 6.6c-1.9 2-2.8 4.8-2.8 8.6M9.9 6.6V5.4')],
  camiseta: [p('M8.5 4 3.5 7l1.8 4 2.2-1v9.5h9V10l2.2 1 1.8-4-5-3a3.5 3.5 0 0 1-7 0z')],
  calca: [p('M7 4h10l1.2 16h-4.4L12 10.5 10.2 20H5.8z'), p('M6.7 7.5h10.6')],
  tenis: [p('M3.5 8.5c1.6 1 3.3.9 4.8-.3l1-.8 3.6 3.9c.7.8 1.6 1.2 2.6 1.4l2.7.5c1.6.3 2.8 1.6 2.8 3.2V17H3.5z'), p('M3.5 14.4H21M11 9.8l-1.5 1.3M12.9 11.8l-1.4 1.2')],
  trofeu: [p('M8 4h8v5a4 4 0 0 1-8 0z'), p('M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7')],
  /* a curtida: o lança-confete (2026-12-26). Depois de curtir é o confeteSolto, só o cone, cheio e maior: os papeizinhos voaram
     (Confete.tsx) e não ficam parados em volta do símbolo (pedido do dono) */
  confete: [p('M5.8 11.3 2 22l10.7-3.8'), p('M11 13c1.9 1.9 2.8 4.2 2 5s-3.1-.1-5-2-2.8-4.2-2-5 3.1.1 5 2z'), p('M14 10l.2-1.1c.2-.8.9-1.4 1.8-1.4h.4c.9 0 1.5-.8 1.4-1.6A2.9 2.9 0 0 1 19.8 2.8L22 2'), p('M17 15h.4c.7 0 1.3-.5 1.4-1.2.2-.9 1.1-1.5 2-1.1l.8.3'), p('M9 7v-.8c0-.7.5-1.3 1.2-1.4.9-.2 1.5-1.1 1.1-2L11 2'), p('M4 3h.01M22 8h.01M15 2h.01M22 20h.01')],
  confeteSolto: [p('M8 6.3 3 20.5l14.1-5.1c-4.3-1-8.1-4.8-9.1-9.1z', true), p('M15.6 7.9c2.7 2.7 3.9 5.9 2.8 7s-4.3-.1-7-2.8-3.9-5.9-2.8-7 4.3.1 7 2.8z')],
  divulgar: [p('M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z'), p('M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14'), p('M8 6v8')],
  calendario: [r(4, 5, 16, 15, 3), p('M8 3v4M16 3v4M4 10h16')],
  upload: [p('M12 16V4M7.5 8.5 12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15')],
  lapis: [p('M4 20l1-4.2L16.6 4.2a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.2 19z'), p('M14.5 6.3l3.2 3.2')],
  verificado: [p('M12 2.8 14.4 4.4l2.9-.1 1.2 2.7 2.4 1.6-.5 2.9L21 12l-1.6 2.5.5 2.9-2.4 1.6-1.2 2.7-2.9-.1L12 21.2 9.6 19.6l-2.9.1-1.2-2.7-2.4-1.6.5-2.9L3 12l1.6-2.5-.5-2.9 2.4-1.6 1.2-2.7 2.9.1z'), p('m8.6 12.2 2.4 2.4 4.4-4.8')],
  copias: [r(8, 8, 12, 12, 2.5), p('M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2')],
  troca: [p('M4 8h13l-3.5-3.5M20 16H7l3.5 3.5')],
  estrela: [p('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z')],
  ia: [p('M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6z'), p('M18 14l.8 2.2 2.2.8-2.2.8L18 20l-.8-2.2-2.2-.8 2.2-.8z')],
  grade: [r(4, 4, 7, 7, 1.5), r(13, 4, 7, 7, 1.5), r(4, 13, 7, 7, 1.5), r(13, 13, 7, 7, 1.5)],
  menu: [p('M4 7h16M4 12h16M4 17h16')],
  /* a barra de abas (2026-11-17): o halter, o biscoito da dieta e o perfil num círculo */
  halter: [r(2, 9.5, 3, 5, 1), r(5, 6.5, 3, 11, 1.2), r(16, 6.5, 3, 11, 1.2), r(19, 9.5, 3, 5, 1), p('M8 12h8')],
  refeicao: [p('M20.5 12.5A8.5 8.5 0 1 1 11.5 3.5a3 3 0 0 0 4 4 3 3 0 0 0 5 5Z'), c(8.5, 10, 0.6), c(12, 15, 0.6), c(15.5, 13, 0.6), c(9, 15.5, 0.6)],
  perfilCirculo: [c(12, 12, 9), c(12, 10, 3), p('M6.6 18.4a6.5 6.5 0 0 1 10.8 0')],
  opcoes: [p('M4 7h16M7 12h10M10 17h4')],
  /* a tigela de salada (refeição): a tigela e as folhas saindo dela, redesenhada no traço dos outros ícones (2026-11-18) */
  salada: [p('M3 12h18a9 9 0 0 1-18 0Z'), p('M7.5 12c-1.2-1.7-.4-4 1.8-4.1 1.4-.1 2.2 1.1 2 2.4'), p('M12.3 12c-.6-2.6.7-5 3.2-5.2.2 2.3-1 4.1-2.6 5.2'), p('M15.6 12c.5-1.5 1.9-2.4 3.4-2.2'), c(8, 5.2, 0.8), c(18.4, 6.2, 0.8)],
  arroba: [c(12, 12, 4), p('M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8')],
  engrenagem: [p('M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'), c(12, 12, 3)],
  sino: [p('M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z'), p('M10 21a2.2 2.2 0 0 0 4 0')],
  pista: [p('M8 5h8a7 7 0 0 1 0 14H8A7 7 0 0 1 8 5z')],
  somLigado: [p('M11 5 6 9H3v6h3l5 4V5z'), p('M15.5 8.5a5 5 0 0 1 0 7'), p('M18.6 5.4a9.5 9.5 0 0 1 0 13.2')],
  somDesligado: [p('M11 5 6 9H3v6h3l5 4V5z'), p('m16 9.5 5 5M21 9.5l-5 5')],
  sol: [c(12, 12, 4), p('M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4')],
  lua: [p('M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z')],
  grupo: [c(12, 7.5, 3), p('M6 20a6 6 0 0 1 12 0'), c(5, 10, 2.2), p('M1.5 19a4 4 0 0 1 4-4'), c(19, 10, 2.2), p('M22.5 19a4 4 0 0 0-4-4')],
} satisfies Record<string, Primitiva[]>;

export type NomeIcone = keyof typeof ICONES;

type Props = { nome: NomeIcone; tamanho?: number; cor?: string; espessura?: number };

export function Icone({ nome, tamanho = 22, cor = '#ffffff', espessura = 1.7 }: Props) {
  /* a chama é a joia roxa da sequência (ChamaJoia): não é ícone de traço, então ignora cor e espessura */
  if (nome === 'chama') return <View style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }}><ChamaJoia tamanho={tamanho} /></View>;
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={espessura} strokeLinecap="round" strokeLinejoin="round">
      {ICONES[nome].map((it, i) => {
        if (it.t === 'p') return <Path key={i} d={it.d} fill={it.cheio ? cor : 'none'} />;
        if (it.t === 'c') return <Circle key={i} cx={it.cx} cy={it.cy} r={it.r} />;
        return <Rect key={i} x={it.x} y={it.y} width={it.w} height={it.h} rx={it.rx} />;
      })}
    </Svg>
  );
}
