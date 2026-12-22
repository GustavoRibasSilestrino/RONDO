/* As roupas do mascote (desde 2026-12-22). Só entram aqui peças que existem de verdade no modelo 3D: o id é o mesmo de PECAS, em
   public/mascote3d.js. As próximas chegam pelas missões; enquanto isso, o provador mostra "Em breve" no lugar delas.
   Para pôr uma peça nova: a linha dela aqui, a de PECAS e a foto dela em assets/mascote/. */
import type { ImageSourcePropType } from 'react-native';

export type ParteCorpo = 'cabeca' | 'tronco' | 'pernas' | 'pes';
export type Peca = {
  id: string;
  nome: string;
  parte: ParteCorpo;
  tipo: string;          // a categoria, dentro da parte do corpo ("Shorts", "Tênis")
  foto: ImageSourcePropType;
  fixa?: boolean;        // a peça de base: nesta parte do corpo o mascote nunca fica sem nada; ela não sai, só troca por outra
};

export const PARTES: { id: ParteCorpo; nome: string; icone: 'bone' | 'camiseta' | 'calca' | 'tenis'; vazio: string }[] = [
  { id: 'cabeca', nome: 'Cabeça', icone: 'bone', vazio: 'Bonés, óculos e faixas vão aparecer aqui.' },
  { id: 'tronco', nome: 'Tronco', icone: 'camiseta', vazio: 'Camisetas, regatas e jaquetas vão aparecer aqui.' },
  { id: 'pernas', nome: 'Pernas', icone: 'calca', vazio: 'Shorts e calças vão aparecer aqui.' },
  { id: 'pes', nome: 'Pés', icone: 'tenis', vazio: 'Tênis e meias vão aparecer aqui.' },
];

export const PECAS: Peca[] = [
  { id: 'shorts-verde', nome: 'Shorts verde', parte: 'pernas', tipo: 'Shorts', foto: require('../../assets/mascote/shorts-verde.webp'), fixa: true },
  { id: 'tenis-branco', nome: 'Tênis branco', parte: 'pes', tipo: 'Tênis', foto: require('../../assets/mascote/tenis-branco.webp'), fixa: true },   // o tênis também é de base (pedido do dono, 2026-12-22)
];

/* as partes que nunca ficam vazias: a peça vestida nelas não sai, só troca */
export const naoFicaVazia = (parte: ParteCorpo): boolean => PECAS.some((p) => p.fixa && p.parte === parte);

/* o que todo mascote já tem ao ser criado */
export const PECAS_INICIAIS = PECAS.map((p) => p.id);
