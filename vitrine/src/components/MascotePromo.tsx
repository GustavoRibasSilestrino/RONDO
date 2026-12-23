/* A tela do mascote. Desde 2026-12-23 (pedido do dono) ela é um quadro que flutua sobre o preto do site: a imagem dele com o mascote
   nas dunas, e o texto por cima, com as letras da foto que ele mandou de referência (grotesca em negrito, a segunda linha bem
   espaçada e as frases pequenas em maiúsculas). Antes era o mascote em 3D com as partes do corpo do lado; o 3D continua no app.

   A imagem tem duas medidas, as duas feitas da mesma foto, sem mexer no mascote: a deitada tem os lados mais largos, e a em pé
   (celular) tem mais céu em cima, onde fica o texto. */
import deitada from "../assets/cenas/mascote-dunas.webp";
import emPe from "../assets/cenas/mascote-dunas-em-pe.webp";
import { APP_CRIAR } from "../lib/rotas";
import { Btn } from "./ui";

/* o boné e a camiseta: as roupas que ainda vão chegar (app/src/lib/roupas.ts) */
const BONE = ["M3 15.2v-1.7a6.9 6.9 0 0 1 13.8 0v1.7", "M3 15.2h13.8c2.7 0 4.6 1 5 2.8-1.6-.7-3.3-.9-5-.9H4.7A1.7 1.7 0 0 1 3 15.2z", "M9.9 6.6c-1.9 2-2.8 4.8-2.8 8.6M9.9 6.6V5.4"];
const CAMISETA = ["M8.5 4 3.5 7l1.8 4 2.2-1v9.5h9V10l2.2 1 1.8-4-5-3a3.5 3.5 0 0 1-7 0z"];

const FATOS = [
  { nome: "O nome é você quem dá", info: "O app pergunta logo na primeira vez. Dá para trocar depois." },
  { nome: "Os outfits também", info: "No provador, peça por peça. As próximas roupas chegam em breve, pelas missões." },
  { nome: "E ele sai na foto", info: "Escolha a pose: a câmera do app põe o mascote ao seu lado, e a foto vai para a sua publicação." },
];

export function MascotePromo() {
  return (
    <section className="mascote" id="mascote" aria-labelledby="mascote-titulo">
      <div className="mascote-flutua">
        <div className="mascote-quadro">
          <picture>
            <source media="(max-aspect-ratio: 6/5)" srcSet={emPe} width={940} height={1701} />
            <img src={deitada} width={2130} height={941} alt="O mascote do RONDO sorrindo numa duna, com um braço mostrando o bíceps e a outra mão na cintura. Ele usa camiseta preta, shorts verde e tênis" loading="lazy" decoding="async" />
          </picture>
          <div className="mascote-texto">
            <h2 id="mascote-titulo" aria-label="O seu mascote, do seu jeito.">
              <span aria-hidden="true">O seu mascote</span>
              <span className="mascote-espacado" aria-hidden="true">do seu jeito</span>
            </h2>
            <p>No RONDO, cada pessoa cria o seu mascote em 3D.</p>
            <p>Ele mora no seu perfil, já de shorts e tênis, pronto para trocar de outfit.</p>
            <Btn href={APP_CRIAR}>Criar o meu mascote <span className="arrow">→</span></Btn>
          </div>
          <div className="mascote-breve">
            <span aria-hidden="true">
              {[BONE, CAMISETA].map((t) => <svg key={t[0]} viewBox="0 0 24 24">{t.map((d) => <path key={d} d={d} />)}</svg>)}
            </span>
            <p>Bonés e camisetas<br /> em breve.</p>
          </div>
        </div>
      </div>

      <dl className="mascote-fatos wrap">
        {FATOS.map((f) => <div key={f.nome}><dt>{f.nome}</dt><dd>{f.info}</dd></div>)}
      </dl>
    </section>
  );
}
