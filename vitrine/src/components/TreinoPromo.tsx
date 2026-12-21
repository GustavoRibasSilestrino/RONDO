/* A segunda tela da página inicial (desde 2026-12-21, no lugar da divulgação dos mascotinhos, a pedido do dono): fala da
   tela de treinos do app. Mantém a formatação da tela anterior (o título em Archivo com a segunda linha em cinza e uma
   palavra à mão em Caveat, a frase e o botão) e o mesmo jeito limpo: fundo preto e uma fileira reta de quatro cartões
   sóbrios, cada um com um número grande, o nome do recurso e uma linha curta. No celular, uma lista, um embaixo do outro. */

import { APP_CRIAR } from "../lib/rotas";
import { Btn } from "./ui";

const CARTOES = [
  { valor: "80 kg", nome: "A última carga", info: "já preenchida ao abrir" },
  { valor: "1:30", nome: "Descanso", info: "cronômetro entre as séries" },
  { valor: "+2,5 kg", nome: "Próxima carga", info: "sugerida a cada série" },
  { valor: "100 kg", nome: "Recorde", info: "e aviso quando estagnar" },
];

export function TreinoPromo() {
  return (
    <section className="treinos" id="treinos" aria-labelledby="treinos-titulo">
      <div className="treinos-topo">
        <h2 id="treinos-titulo" aria-label="Um treino que lembra da sua última carga.">
          <span className="ln">Um treino que lembra</span>
          <span className="ln trail">da sua última <em className="treinos-mao">carga</em>.</span>
        </h2>
        <p>A tela de treinos abre com o peso da última vez. Registre série a série, descanse no cronômetro e veja a sugestão da próxima carga, os seus recordes e o aviso quando estagnar.</p>
        <Btn href={APP_CRIAR}>Começar a treinar <span className="arrow">→</span></Btn>
      </div>

      <ul className="treinos-fileira" aria-label="O que a tela de treinos faz">
        {CARTOES.map((c) => (
          <li key={c.nome} className="treinos-cartao">
            <span className="treinos-valor">{c.valor}</span>
            <b>{c.nome}</b>
            <span className="treinos-info"><i aria-hidden="true" />{c.info}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
