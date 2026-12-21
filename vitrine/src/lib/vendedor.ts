/* Quem responde pelo site e pelos planos pagos (desde 2026-12-01; a loja de mascotinhos saiu em 2026-12-21): a lei de comércio eletrônico (Decreto 7.962/2013, art. 2º) pede que o site
   mostre o nome, o CPF ou CNPJ, o endereço físico e o contato de quem vende.

   Decisão do dono (2026-12-01): não publicar o CPF nem o endereço. Ele vai abrir um MEI; com o CNPJ, coloca no Vercel a
   variável VITE_VENDEDOR_DOCUMENTO (ex.: "CNPJ 00.000.000/0001-00") e o site passa a mostrá-la no rodapé e nos
   Termos. O dado não fica no código. Sem a variável, nada aparece. O endereço ficou de fora a pedido dele. */
const limpo = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const VENDEDOR = {
  nome: "Gustavo Ribas Silestrino",
  documento: limpo(import.meta.env.VITE_VENDEDOR_DOCUMENTO),
};

/* o documento de quem vende (vazio enquanto a variável não existir) */
export const identificacao = () => VENDEDOR.documento;
