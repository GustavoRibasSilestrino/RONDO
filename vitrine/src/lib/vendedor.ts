/* Quem vende na loja do site (desde 2026-12-01): a lei de comércio eletrônico (Decreto 7.962/2013, art. 2º) pede que o site
   mostre, em lugar fácil de ver, o nome, o CPF ou CNPJ, o endereço físico e o contato de quem vende. O dono escolheu
   identificar-se como pessoa física, com o CPF.

   O CPF e o endereço NÃO ficam no código (o repositório não é lugar de dado pessoal): vêm das variáveis do Vercel,
   VITE_VENDEDOR_DOCUMENTO (ex.: "CPF 000.000.000-00") e VITE_VENDEDOR_ENDERECO (rua, número, cidade, UF e CEP), colocadas
   pelo dono no painel. O site é montado com elas e as mostra no rodapé, na loja e nos Termos. Sem elas, nada aparece.
   Se um dia virar MEI, é só trocar o valor por "CNPJ 00.000.000/0001-00" e o endereço comercial. */
const limpo = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const VENDEDOR = {
  nome: "Gustavo Ribas Silestrino",
  documento: limpo(import.meta.env.VITE_VENDEDOR_DOCUMENTO),
  endereco: limpo(import.meta.env.VITE_VENDEDOR_ENDERECO),
};

/* "CPF ... · Rua ..., Cidade - UF, CEP ..." (só o que estiver preenchido) */
export const identificacao = () => [VENDEDOR.documento, VENDEDOR.endereco].filter(Boolean).join(" · ");
