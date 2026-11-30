/* (cópia de app/src/lib/forcaSenha.ts: mude os dois juntos) Os requisitos da senha nova e a força dela em % (pedido do dono, 2026-11-30: "requisitos mínimos para a criação da senha e a
   barrinha embaixo contando a % de segurança").

   Requisitos (os mesmos que o servidor confere em backend/app/esquemas.py, `senha_forte`): pelo menos 10 caracteres, uma letra
   maiúscula, um número e um símbolo. A senha atual de quem entra não passa por aqui: contas antigas podem ter senha mais simples.

   A força (0 a 100) soma o tamanho (até 40 pontos, cheio aos 16 caracteres) e a variedade (minúscula 10, maiúscula 15, número 15,
   símbolo 20) e desconta o que é fácil de adivinhar: palavras e sequências comuns ("senha", "123", "qwerty", "rondo"...) e o
   mesmo caractere repetido. Enquanto falta algum requisito, ela não passa de 60%. Usada em componentes/ForcaSenha.tsx. */

export const SENHA_MIN_FORTE = 10;

export type Requisito = 'tamanho' | 'maiuscula' | 'numero' | 'simbolo';
export const REQUISITOS: Requisito[] = ['tamanho', 'maiuscula', 'numero', 'simbolo'];

export function requisitosDe(senha: string): Record<Requisito, boolean> {
  return {
    tamanho: [...senha].length >= SENHA_MIN_FORTE,
    maiuscula: /\p{Lu}/u.test(senha),
    numero: /\d/.test(senha),
    simbolo: /[^\p{L}\p{N}\s]/u.test(senha),
  };
}

export function senhaAtende(senha: string): boolean {
  return Object.values(requisitosDe(senha)).every(Boolean);
}

/* o que todo mundo tenta primeiro: se a senha contém uma destas, perde pontos */
const COMUNS = ['senha', 'password', 'qwerty', 'asdf', 'abc', '123', '321', '000', '111', 'rondo', 'admin', 'brasil', 'amor', 'teste', 'iloveyou', 'futebol'];

export function forcaDe(senha: string): number {
  if (!senha) return 0;
  const letras = [...senha];
  const req = requisitosDe(senha);
  let pontos = (Math.min(letras.length, 16) / 16) * 40;
  if (/\p{Ll}/u.test(senha)) pontos += 10;
  if (req.maiuscula) pontos += 15;
  if (req.numero) pontos += 15;
  if (req.simbolo) pontos += 20;
  const minuscula = senha.toLowerCase();
  if (COMUNS.some((c) => minuscula.includes(c))) pontos -= 20;
  if (/(.)\1\1/u.test(senha)) pontos -= 10;                           // aaa, 111
  if (new Set(letras).size <= Math.ceil(letras.length / 3)) pontos -= 15;   // poucos caracteres diferentes
  if (!Object.values(req).every(Boolean)) pontos = Math.min(pontos, 60);
  return Math.max(0, Math.min(100, Math.round(pontos)));
}

export type Nivel = 'fraca' | 'media' | 'forte' | 'muitoForte';
export function nivelDe(forca: number): Nivel {
  return forca < 40 ? 'fraca' : forca < 70 ? 'media' : forca < 90 ? 'forte' : 'muitoForte';
}

type Idioma = 'pt' | 'en' | 'es';
export const TEXTOS_SENHA: Record<Idioma, { req: Record<Requisito, string>; nivel: Record<Nivel, string>; seguranca: string; falta: string }> = {
  pt: {
    req: { tamanho: `Pelo menos ${SENHA_MIN_FORTE} caracteres`, maiuscula: 'Uma letra maiúscula', numero: 'Um número', simbolo: 'Um símbolo (! @ # $ ...)' },
    nivel: { fraca: 'Fraca', media: 'Média', forte: 'Forte', muitoForte: 'Muito forte' },
    seguranca: 'Segurança da senha',
    falta: 'A senha precisa cumprir todos os requisitos.',
  },
  en: {
    req: { tamanho: `At least ${SENHA_MIN_FORTE} characters`, maiuscula: 'One capital letter', numero: 'One number', simbolo: 'One symbol (! @ # $ ...)' },
    nivel: { fraca: 'Weak', media: 'Fair', forte: 'Strong', muitoForte: 'Very strong' },
    seguranca: 'Password strength',
    falta: 'The password must meet all the requirements.',
  },
  es: {
    req: { tamanho: `Al menos ${SENHA_MIN_FORTE} caracteres`, maiuscula: 'Una letra mayúscula', numero: 'Un número', simbolo: 'Un símbolo (! @ # $ ...)' },
    nivel: { fraca: 'Débil', media: 'Media', forte: 'Fuerte', muitoForte: 'Muy fuerte' },
    seguranca: 'Seguridad de la contraseña',
    falta: 'La contraseña debe cumplir todos los requisitos.',
  },
};
