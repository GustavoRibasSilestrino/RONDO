/* Os estados do RONDIN e o ritmo simulado da fala. Até 2026-12-21 aqui ficava também a conta da esfera de pontos; desde essa
   data o RONDIN é uma bolinha com olhinhos (lib/rondinVida.ts e componentes/BolaRondin.tsx). */

/* quanto o RONDIN se mexe: parado quase quieto, ouvindo atento, pensando (trabalhando numa resposta), falando forte e
   irregular como a voz */
export type EstadoOrbe = 'quieto' | 'ouvindo' | 'pensando' | 'falando';
export function amplitude(estado: EstadoOrbe, t: number): number {
  if (estado === 'falando') return 0.4 + 0.6 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.35 * Math.sin(t * 13));
  if (estado === 'pensando') return 0.16 + 0.08 * Math.sin(t * 6.2);
  if (estado === 'ouvindo') return 0.22 + 0.1 * Math.sin(t * 2.4);
  return 0.06 + 0.04 * Math.sin(t * 1.2);
}
/* o que o RONDIN está fazendo, para a etiqueta ao lado do nome */
export const ROTULO_ESTADO: Record<EstadoOrbe, string> = { quieto: 'EM ESPERA', ouvindo: 'OUVINDO', pensando: 'PROCESSANDO', falando: 'FALANDO' };
