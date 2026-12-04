/* Clubes da comunidade: as cores das capas e as categorias. Os clubes em si vêm do servidor (api/social.ts). */
import type { NomeIcone } from '../componentes/Icone';
import type { CategoriaGrupo } from '../tipos';

/* capas: pares de cor (topo, fundo), em degradê de cima para baixo (componentes da comunidade, Capa.tsx).
   Desde 2026-12-04 (pedido do dono: as telas de criar "com menos cara de IA"): seis tons de floresta bem diferentes entre si,
   no verde e preto do app. Antes eram seis cinzas quase iguais. O índice é o que fica guardado no servidor (0 a 5): os clubes e
   desafios que já existem só trocam de tom. Todos escuros embaixo, onde fica o texto branco. */
export const CORES_GRUPO: readonly (readonly [string, string])[] = [
  ['#16a34a', '#0b3d1f'],   // floresta
  ['#0d9488', '#0a3532'],   // lago
  ['#65a30d', '#233a08'],   // musgo
  ['#047857', '#052a1f'],   // pinheiro
  ['#57534e', '#1c1917'],   // pedra
  ['#2b2f2c', '#080a09'],   // noite
];
export const NOMES_CORES = ['Floresta', 'Lago', 'Musgo', 'Pinheiro', 'Pedra', 'Noite'] as const;

export const CATEGORIAS: { id: CategoriaGrupo; nome: string; icone: NomeIcone }[] = [
  { id: 'treino', nome: 'Treino', icone: 'treino' },
  { id: 'corrida', nome: 'Corrida', icone: 'pista' },
  { id: 'dieta', nome: 'Dieta', icone: 'dieta' },
  { id: 'constancia', nome: 'Constância', icone: 'chama' },
  { id: 'outro', nome: 'Outro', icone: 'grupo' },
];

export const categoria = (id: CategoriaGrupo) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1];
