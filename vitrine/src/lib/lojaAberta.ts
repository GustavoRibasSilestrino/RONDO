/* A loja está vendendo de verdade? (GET /loja/estado, desde 2026-11-30.) Enquanto não se sabe, ou se o servidor não
   responde, vale "fechada": os avisos de "prévia: nada é cobrado" ficam na tela, e somem sozinhos quando a loja abrir
   (LOJA_ABERTA no servidor, com a Stripe de verdade). Uma pergunta só por página. */
import { useEffect, useState } from "react";
import { estadoDaLoja } from "./api";

let pedido: Promise<boolean> | null = null;
const perguntar = () => (pedido ??= estadoDaLoja().then((e) => e.aberta).catch(() => false));

export function useLojaAberta(): boolean {
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    let vale = true;
    void perguntar().then((a) => { if (vale) setAberta(a); });
    return () => { vale = false; };
  }, []);
  return aberta;
}
