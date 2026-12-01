/* Segurança da conta: alterar a senha. O app valida os campos e o servidor confere a senha atual (POST /auth/senha). */
import { guardarToken } from './sessao';
import { chamar } from './cliente';
import { trocarSenhaNoServidor } from './sincronia';

import { senhaAtende } from '../lib/forcaSenha';

/* senha nova: 10 caracteres, maiúscula, número e símbolo desde 2026-11-30 (lib/forcaSenha.ts; o servidor confere também) */
const SENHA_MIN_ANTIGA = 6;          // contas criadas antes podem ter senha de 6 ou 7: a senha atual é aceita assim

export function validarNovaSenha(atual: string, nova: string, repetida: string): { atual?: string; nova?: string; repetida?: string } {
  const erros: { atual?: string; nova?: string; repetida?: string } = {};
  if (atual.length < SENHA_MIN_ANTIGA) erros.atual = 'Digite a sua senha atual.';
  if (!senhaAtende(nova)) erros.nova = 'A nova senha precisa ter pelo menos 10 caracteres, uma letra maiúscula, um número e um símbolo.';
  else if (nova === atual) erros.nova = 'A nova senha precisa ser diferente da atual.';
  if (repetida !== nova) erros.repetida = 'As senhas não são iguais.';
  return erros;
}

export async function alterarSenha(atual: string, nova: string): Promise<void> {
  /* ao trocar a senha, o servidor invalida todos os tokens antigos (outros aparelhos saem) e devolve um novo para este */
  const r = await trocarSenhaNoServidor(atual, nova);
  if (r?.token) await guardarToken(r.token);
}

/* ---------- trocar o e-mail da conta (backend/app/rotas/auth.py, desde 2026-12-01) ----------
   1. a senha (e o código da 2FA, se ligada) e o e-mail novo: o servidor manda um código de 6 números para o e-mail NOVO.
   2. o código: o e-mail muda, a sessão continua e o e-mail antigo recebe um aviso com "Proteger minha conta". */
export const pedirTrocaEmail = (novo: string, senha: string, codigo?: string) =>
  chamar<{ status: string }>('POST', '/auth/email/pedir', { novo: novo.trim(), senha, codigo: codigo?.trim() || undefined });
export const confirmarTrocaEmail = (codigo: string) => chamar<{ email: string }>('POST', '/auth/email/confirmar', { codigo: codigo.trim() });

/* ---------- verificação em duas etapas (backend/app/rotas/dois_fatores.py) ----------
   Ligar: a senha → o segredo e o QR code → o primeiro código do aplicativo liga e devolve os 8 códigos de reserva. */
export type Situacao2f = { ativo: boolean; reservas_restantes: number };
export const situacao2f = () => chamar<Situacao2f>('GET', '/auth/2fa');
export const iniciar2f = (senha: string) => chamar<{ segredo: string; endereco: string }>('POST', '/auth/2fa/iniciar', { senha });
export const ativar2f = (codigo: string) => chamar<{ codigos_reserva: string[] }>('POST', '/auth/2fa/ativar', { codigo });
export const desativar2f = (senha: string, codigo: string) => chamar<Situacao2f>('POST', '/auth/2fa/desativar', { senha, codigo });
export const novasReservas2f = (senha: string, codigo: string) => chamar<{ codigos_reserva: string[] }>('POST', '/auth/2fa/reserva', { senha, codigo });
