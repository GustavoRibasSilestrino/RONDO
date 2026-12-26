/* Confirmação ao sair de um clube: "Certeza que quer decepcionar o adm?". Sair só acontece depois do segundo toque. */
import React from 'react';
import { Confirmacao } from '../../componentes/Confirmacao';

type Props = { aberto: boolean; nome: string; aoFechar: () => void; aoConfirmar: () => void };

export function ConfirmarSaida({ aberto, nome, aoFechar, aoConfirmar }: Props) {
  return (
    <Confirmacao
      aberta={aberto} aoFechar={aoFechar} titulo="Sair do clube" pergunta="Certeza que quer decepcionar o adm?"
      frase={`Você vai sair de ${nome}. As publicações do clube deixam de aparecer no seu Feed. Dá para voltar quando quiser (em clube privado, só com o código de convite).`}
      ficar="Ficar" confirmar="Sair" aoConfirmar={aoConfirmar}
    />
  );
}
