/* A imagem do prato na Dieta (desde 2026-12-21): o servidor busca fotos de um prato parecido com os alimentos da refeição (Pexels).
   Sem a chave da Pexels no servidor a busca volta 503: o app então oferece só a foto do prato. */
import { chamar } from './cliente';

export type FotoPrato = { url: string; autor: string; link: string };

export const buscarImagemPrato = (alimentos: string[]) =>
  chamar<{ itens: FotoPrato[] }>('GET', `/dieta/imagem?${alimentos.slice(0, 20).map((a) => `alimentos=${encodeURIComponent(a.slice(0, 80))}`).join('&')}`);
