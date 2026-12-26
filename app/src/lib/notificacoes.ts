/* O que chega para o perfil vira notificação. Os níveis novos são avisos locais (estado.notificacoes); curtidas, comentários e
   seguidores vêm do servidor e entram só na contagem (estado.social.naoLidas). */
import type { Estado, Notificacao } from '../tipos';

/* avisos da coleção de brownies e das trocas, que saíram do app em 2026-12-22 (pedido do dono): os antigos, guardados no aparelho
   ou no servidor, não aparecem mais. Os de nível novo eram gravados com o mesmo tipo, mas sem o mascote (`ref`): esses ficam. */
export const avisoAntigo = (n: { tipo: Notificacao['tipo']; ref?: string }): boolean =>
  n.tipo === 'medalha' || n.tipo === 'troca' || n.tipo === 'troca_ok' || (n.tipo === 'brownie' && !!n.ref);

export const naoLidas = (e: Estado): number => e.notificacoes.filter((n) => !n.lida && !avisoAntigo(n)).length + e.social.naoLidas;

export function adicionar(e: Estado, n: Pick<Estado['notificacoes'][number], 'tipo' | 'texto'> & { ref?: string }): void {
  e.notificacoes.unshift({ ...n, id: `n${Date.now()}${Math.floor(Math.random() * 1000)}`, quando: Date.now(), lida: false });
  e.notificacoes = e.notificacoes.slice(0, 80);
}
