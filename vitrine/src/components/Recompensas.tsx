/* As recompensas das missões (desde 2026-12-21, pedido do dono: tirar o botão "Mascotes" do topo do site e deixar uma tela
   discreta falando dos mascotes como recompensa). Logo depois da tela dos treinos, no mesmo fundo preto e nas mesmas letras,
   mas menor: um título curto, uma frase, cinco mascotes pequenos (um de cada raridade, do comum ao lendário) e um link de
   texto para a coleção. Sem cartões, sem preço, sem movimento. */

import { RARIDADES, TOTAL_MASCOTES, nomeDe } from "../data/loja";
import { LOJA, Mascote } from "./LojaPartes";

/* um de cada raridade, [linha, coluna] da folha (a linha é a raridade: 0 comum ... 4 lendária) */
const FILEIRA: [number, number][] = [[0, 11], [1, 8], [2, 2], [3, 9], [4, 4]];

export function Recompensas() {
  return (
    <section className="recompensas" id="recompensas" aria-labelledby="recompensas-titulo">
      <p className="recompensas-olho">Recompensas das missões</p>
      <h2 id="recompensas-titulo" aria-label="Cada missão cumprida vale um mascote.">
        <span className="ln">Cada missão cumprida</span>
        <span className="ln trail">vale um <em className="recompensas-mao">mascote</em>.</span>
      </h2>
      <p className="recompensas-texto">
        São {TOTAL_MASCOTES} mascotinhos de treino, do comum ao lendário. Nenhum está à venda: eles só chegam cumprindo as
        missões do app, e os repetidos dá para trocar com os amigos.
      </p>
      <ul className="recompensas-fileira" aria-label="Um mascote de cada raridade">
        {FILEIRA.map(([linha, coluna]) => {
          const r = RARIDADES[linha];
          return (
            <li key={`${linha}-${coluna}`} data-r={r.id}>
              <Mascote linha={linha} coluna={coluna} rotulo={`${nomeDe(linha, coluna)}, ${r.nome.toLowerCase()}`} />
              <span className="recompensas-raridade"><i aria-hidden="true" />{r.nome}</span>
            </li>
          );
        })}
      </ul>
      <a className="recompensas-link" href={LOJA}>Ver a coleção <span aria-hidden="true">→</span></a>
    </section>
  );
}
