/* A divulgação paga de uma publicação (backend/app/servicos/divulgacao.py). Os preços vêm do servidor. */
import { chamar } from './cliente';
import type { PostSocial } from './social';

export type PlanoDivulgacao = { dias: number; valor: number };   // valor em centavos
export type Divulgacao = { id: number; post: PostSocial; dias: number; situacao: 'no_ar' | 'na_fila' | 'terminou'; inicio: number; fim: number; vistas: number };
export type EstadoDivulgacao = { aparece: boolean; pode: boolean; teste: boolean; planos: PlanoDivulgacao[]; minhas: Divulgacao[] };

export const lerDivulgacao = () => chamar<EstadoDivulgacao>('GET', '/divulgacao');
export const pagarDivulgacao = (postId: number, dias: number) =>
  chamar<{ pedido: number; client_secret: string; chave: string }>('POST', '/divulgacao/checkout', { post_id: postId, dias });
export const verPagamento = (pedido: number) => chamar<{ status: string; fim: number | null }>('GET', `/divulgacao/pedido/${pedido}`);
