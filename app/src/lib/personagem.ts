/* O mascote da pessoa: criar, dar nome e montar outfits. Fica no estado (`personagem`), sobe para o servidor junto com os outros
   dados da conta e só a própria pessoa vê o nome dele. */
import type { Look, Personagem } from '../tipos';
import { naoFicaVazia, PECAS, PECAS_INICIAIS } from './roupas';

export const NOME_MAX = 20;
export const LOOK_MAX = 18;
export const LOOKS_MAX = 12;

const novoId = (): string => `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const limpar = (t: string): string => t.replace(/\s+/g, ' ').trim();

/* o que há de errado com o nome digitado; vazio se está bom */
export function erroDoNome(texto: string): string {
  const n = limpar(texto);
  if (n.length < 2) return 'Escreva um nome com pelo menos 2 letras.';
  if (!/[\p{L}\p{N}]/u.test(n)) return 'Use letras ou números no nome.';
  return '';
}

export function criarPersonagem(nome: string, corpo: Personagem['corpo'] = 'homem'): Personagem {
  const look: Look = { id: novoId(), nome: 'Casual', pecas: [...PECAS_INICIAIS] };
  return { nome: limpar(nome).slice(0, NOME_MAX), corpo, looks: [look], look: look.id, criadoEm: new Date().toISOString() };
}

export const lookAtual = (p: Personagem): Look => p.looks.find((l) => l.id === p.look) ?? p.looks[0];

/* as peças vestidas que existem hoje. A peça de base entra sozinha quando não há outra na mesma parte do corpo */
export const vestidas = (l: Look): string[] =>
  PECAS.filter((x) => l.pecas.includes(x.id) || (x.fixa && !PECAS.some((y) => y.parte === x.parte && y.id !== x.id && l.pecas.includes(y.id)))).map((x) => x.id);

/* as mudanças abaixo recebem a cópia do estado, dentro de um commit */
export function novoLook(p: Personagem, nome: string, copiarDe?: Look): void {
  const look: Look = { id: novoId(), nome: limpar(nome).slice(0, LOOK_MAX), pecas: [...(copiarDe ?? lookAtual(p)).pecas] };
  p.looks.push(look);
  p.look = look.id;
}
export function apagarLook(p: Personagem, id: string): void {
  if (p.looks.length < 2) return;
  p.looks = p.looks.filter((l) => l.id !== id);
  if (p.look === id) p.look = p.looks[0].id;
}
/* veste ou tira a peça; numa categoria só cabe uma de cada vez (um tênis troca o outro). Nas pernas e nos pés a peça vestida não
   sai: só troca, quando a pessoa toca em outra */
export function alternarPeca(p: Personagem, id: string): void {
  const l = lookAtual(p), peca = PECAS.find((x) => x.id === id);
  if (!peca) return;
  const base = naoFicaVazia(peca.parte);
  if (vestidas(l).includes(id)) { if (!base) l.pecas = l.pecas.filter((x) => x !== id); return; }
  const mesmas = PECAS.filter((x) => x.parte === peca.parte && (base || x.tipo === peca.tipo)).map((x) => x.id);
  l.pecas = [...l.pecas.filter((x) => !mesmas.includes(x)), id];
}
