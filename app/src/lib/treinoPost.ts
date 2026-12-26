/* O treino concluído que se compartilha (2026-12-26, pedido do dono): só o nome e o tempo, dentro dos limites do servidor
   (TreinoPost em backend/app/esquemas_social.py). É uma cópia: apagar o treino depois não muda o que foi compartilhado. */
import type { TreinoPost } from '../api/social';
import type { Treino } from '../tipos';

export const treinoDoFeito = (t: Pick<Treino, 'nome' | 'inicio' | 'fim'>): TreinoPost => ({
  nome: t.nome.trim().slice(0, 60) || 'Treino',
  minutos: Math.min(1440, Math.max(1, Math.round((t.fim - t.inicio) / 60000) || 1)),
});
