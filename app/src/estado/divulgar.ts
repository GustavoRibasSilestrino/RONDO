/* A tela de divulgar é uma só, montada no App.tsx, e abre de qualquer lugar: dos três pontinhos de uma publicação sua ou do menu do
   perfil. Aqui fica o que está aberto e se esta conta vê a opção (o servidor decide).
   Só no navegador: as lojas de aplicativos exigem que anúncio dentro do app instalado seja vendido pela compra delas. */
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { lerDivulgacao } from '../api/divulgacao';
import type { PostSocial } from '../api/social';
import { useLoja } from './loja';

type Tela = { aberta: boolean; post: PostSocial | null };
let tela: Tela = { aberta: false, post: null };
let conta = 0;            // de quem é a resposta guardada
let aparece = false;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export const abrirDivulgar = (post: PostSocial | null = null) => { tela = { aberta: true, post }; avisar(); };
export const fecharDivulgar = () => { tela = { ...tela, aberta: false }; avisar(); };
export const useTelaDivulgar = (): Tela => useSyncExternalStore(assinar, () => tela, () => tela);

/* `perguntar`: só quem tem onde mostrar a opção pergunta ao servidor, e uma vez por conta */
export function useDivulga(perguntar: boolean): boolean {
  const { estado } = useLoja();
  const eu = estado.social.id;
  const sim = useSyncExternalStore(assinar, () => aparece, () => aparece);
  useEffect(() => {
    if (!perguntar || Platform.OS !== 'web' || eu <= 0 || conta === eu) return;
    conta = eu; aparece = false;
    lerDivulgacao().then((e) => { if (conta === eu) { aparece = e.aparece; avisar(); } }).catch(() => { if (conta === eu) conta = 0; });
  }, [perguntar, eu]);
  return sim && conta === eu;
}
