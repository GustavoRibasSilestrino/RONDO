/* A tela do mascote. Desde 2026-12-23 (pedido do dono) ela é um quadro que flutua sobre o preto do site: a imagem dele com o mascote
   nas dunas, e o texto por cima, com as letras da foto que ele mandou de referência (grotesca em negrito, a segunda linha bem
   espaçada e as frases pequenas em maiúsculas). Antes era o mascote em 3D com as partes do corpo do lado; o 3D continua no app.

   A imagem tem duas medidas, as duas feitas da mesma foto, sem mexer no mascote: a deitada tem os lados mais largos, e a em pé
   (celular) tem mais céu em cima, onde fica o texto.
   Desde 2026-12-23 (pedido do dono) o texto chama o mascote de PERSONAL: "o seu personal", "criar o meu personal". */
import deitada from "../assets/cenas/mascote-dunas.webp";
import emPe from "../assets/cenas/mascote-dunas-em-pe.webp";
import { APP_CRIAR } from "../lib/rotas";
import { Btn } from "./ui";

const FATOS = [
  { nome: "O nome é você quem dá", info: "O app pergunta logo na primeira vez. Dá para trocar depois." },
  { nome: "Os outfits também", info: "No provador, peça por peça. As próximas roupas chegam em breve, pelas missões." },
  { nome: "E ele sai na foto", info: "Escolha a pose: a câmera do app põe o personal ao seu lado, e a foto vai para a sua publicação." },
];

export function MascotePromo() {
  return (
    <section className="mascote" id="mascote" aria-labelledby="mascote-titulo">
      <div className="mascote-flutua">
        <div className="mascote-quadro">
          <picture>
            <source media="(max-aspect-ratio: 6/5)" srcSet={emPe} width={940} height={1701} />
            <img src={deitada} width={2130} height={941} alt="O personal do RONDO sorrindo numa duna, com um braço mostrando o bíceps e a outra mão na cintura. Ele usa camiseta preta, shorts verde e tênis" loading="lazy" decoding="async" />
          </picture>
          <div className="mascote-texto">
            <h2 id="mascote-titulo" aria-label="O seu personal, do seu jeito.">
              <span aria-hidden="true">O seu personal</span>
              <span className="mascote-espacado" aria-hidden="true">do seu jeito</span>
            </h2>
            <p>No RONDO, cada pessoa cria o seu personal em 3D.</p>
            <p>Ele mora no seu perfil, já de shorts e tênis, pronto para trocar de outfit.</p>
            <Btn href={APP_CRIAR}>Criar o meu personal <span className="arrow">→</span></Btn>
          </div>
        </div>
      </div>

      <dl className="mascote-fatos wrap">
        {FATOS.map((f) => <div key={f.nome}><dt>{f.nome}</dt><dd>{f.info}</dd></div>)}
      </dl>
    </section>
  );
}
