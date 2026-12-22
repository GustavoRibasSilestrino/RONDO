/* As telas do mascote que abrem por cima do app: a criação (sozinha, uma vez, depois que o RONDIN se despede), o provador e a
   câmera. A foto escolhida segue para uma publicação nova. Quem disser "Agora não" não vê o convite de novo neste aparelho: ele
   continua na aba do cabide do perfil. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { useLoja } from '../../estado/loja';
import type { ParteCorpo } from '../../lib/roupas';
import type { Midia } from '../../tipos';
import { Compositor } from '../comunidade/Compositor';
import { CriarMascote } from './CriarMascote';
import { FotoComMascote } from './FotoComMascote';
import { Provador } from './Provador';

export type TelaMascote = 'criar' | 'foto' | 'provador' | `provador:${ParteCorpo}`;   // o provador pode abrir direto numa parte do corpo
const ESPERA = 650;   // ms: uma tela cheia termina de fechar antes de a outra abrir (no iPhone, duas ao mesmo tempo travam)

export function MascoteDoApp({ tela, aoTela, livre, aoMissoes }: {
  tela: TelaMascote | null; aoTela: (t: TelaMascote | null) => void;
  livre: boolean;   // nada por cima do app: só então o convite aparece sozinho
  aoMissoes: () => void;
}) {
  const { estado, puxado } = useLoja();
  const email = estado.usuario?.email ?? '';
  const chave = `yy.mascote.depois.${email}`;
  const [primeira, setPrimeira] = useState(false);
  const [foto, setFoto] = useState<Midia | null>(null);

  const convidar = livre && puxado && !!email && !estado.personagem && !tela && !primeira;
  useEffect(() => {
    if (!convidar) return undefined;
    let vivo = true;
    AsyncStorage.getItem(chave).then((v) => { if (vivo && !v) setPrimeira(true); }).catch(() => {});
    return () => { vivo = false; };
  }, [convidar, chave]);
  const fecharPrimeira = () => { setPrimeira(false); AsyncStorage.setItem(chave, '1').catch(() => {}); };
  const depois = (f: () => void) => { setTimeout(f, ESPERA); };
  const publicar = (m: Midia) => { aoTela(null); depois(() => setFoto(m)); };

  return (
    <>
      <CriarMascote aberto={primeira || tela === 'criar'} aoFechar={() => { if (primeira) fecharPrimeira(); aoTela(null); }} aoProvador={() => depois(() => aoTela('provador'))} />
      <Provador aberto={!!tela?.startsWith('provador')} parteInicial={tela?.split(':')[1] as ParteCorpo | undefined} aoFechar={() => aoTela(null)} aoMissoes={() => { aoTela(null); aoMissoes(); }} aoUsarFoto={publicar} />
      <FotoComMascote aberta={tela === 'foto'} aoFechar={() => aoTela(null)} aoUsar={publicar} />
      <Compositor aberto={foto !== null} aoFechar={() => setFoto(null)} grupoInicial={null} midiaInicial={foto} />
    </>
  );
}
