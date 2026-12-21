/* A divulgação da lojinha na página inicial (desde 2026-11-18, no lugar das pastas do treino, a pedido do dono).
   Histórico: a barraca com os três pacotes (até 2026-11-27), a janela para a feirinha com cinco mascotes (até 2026-12-16) e a
   estante de brinquedos com duas prateleiras (até 2026-12-18).
   Desde 2026-12-18 (pedido do dono, com a referência de uma vitrine de potes de geleia que giram numa roda: "do jeito que está
   tá muito feio"): o convite fica no alto, centralizado, e embaixo dele nasce um grande disco roxo com o nome da loja escrito
   em volta da borda. Em cima do disco, vinte mascotes ficam numa roda, cada um inclinado no sentido dela, com as estrelas da
   raridade. Ao rolar a página, a roda gira (e o texto do disco gira ao contrário). No computador, uma etiqueta segue o mouse
   sobre a roda: "Ver na loja", ou o nome e o preço do mascote embaixo dele.
   No mesmo dia (pedido do dono: "tire isso, deixe a loja mais clean, eles em linha reta, nada tão exagerado") o disco e a
   roda saíram: agora são cinco cartões lado a lado numa fileira reta, um de cada raridade, do comum ao lendário, cada um com
   o mascote, o nome, a raridade e o preço. Sem movimento além de um leve realce ao passar o mouse. Fundo preto. */

import { RARIDADES, TOTAL_MASCOTES, nomeDe } from "../data/loja";
import { LOJA, Mascote } from "./LojaPartes";
import { Btn } from "./ui";

/* um de cada raridade, [linha, coluna] da folha (a linha é a raridade: 0 comum ... 4 lendária) */
const FILEIRA: [number, number][] = [[0, 11], [1, 8], [2, 2], [3, 9], [4, 4]];

export function LojaPromo() {
  return (
    <section className="lojinha" id="loja" aria-labelledby="lojinha-titulo">
      <div className="lojinha-topo">
        {/* desde 2026-12-18 (pedido do dono) nas mesmas letras da primeira tela: o título em Archivo, com a palavra "portas"
            escrita à mão em Caveat, a frase e o botão na Bricolage */}
        <h2 id="lojinha-titulo" aria-label="Mascotinhos se conquistam treinando.">
          <span className="ln">Mascotinhos se</span>
          <span className="ln trail">conquistam <em className="lojinha-mao">treinando</em>.</span>
        </h2>
        <p>{TOTAL_MASCOTES} mascotinhos de treino para colecionar, do comum ao lendário. Nenhum está à venda: cada um chega quando você cumpre uma missão no app.</p>
        <Btn href={LOJA}>Ver a coleção <span className="arrow">→</span></Btn>
      </div>

      <ul className="lojinha-fileira" aria-label="Alguns mascotes da loja">
        {FILEIRA.map(([linha, coluna]) => {
          const r = RARIDADES[linha], nome = nomeDe(linha, coluna);
          return (
            <li key={`${linha}-${coluna}`} data-r={r.id}>
              <a className="lojinha-cartao" href={LOJA} aria-label={`${nome}, ${r.nome.toLowerCase()}: ver na coleção`}>
                <span className="lojinha-foto"><Mascote linha={linha} coluna={coluna} /></span>
                <b>{nome}</b>
                <span className="lojinha-info"><i aria-hidden="true" />{r.nome}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
