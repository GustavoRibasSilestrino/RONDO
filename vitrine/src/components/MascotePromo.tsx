/* A tela do mascote (desde 2026-12-22, pedido do dono): no lugar da antiga "Recompensas das missões", com os brownezinhos. O
   mascote novo em pé, grande, e o que a pessoa faz com ele no app: dar um nome, montar outfits e tirar foto junto. Desde
   2026-12-23 ele aparece na pose do bíceps, na foto e no 3D; tocado, mostra o músculo.

   O 3D é a página do app (app/public/personagem.html) num quadro. Até ele carregar fica a foto do mascote, no mesmo lugar e
   tamanho, então nada pisca nem pula na troca. Ele só começa a carregar quando a tela chega perto; com a economia de dados
   ligada, só quando a pessoa toca numa parte do corpo. Os botões do lado aproximam a câmera, como no provador. */
import { useEffect, useRef, useState } from "react";
import naPose from "../assets/mascote/homem-biceps.webp";
import shorts from "../assets/mascote/shorts-verde.webp";
import tenis from "../assets/mascote/tenis-branco.webp";
import { APP_CRIAR, MASCOTE_3D } from "../lib/rotas";
import { Btn, TituloLimpo } from "./ui";

type Parte = "corpo" | "cabeca" | "tronco" | "pernas" | "pes";
/* `tem`: o que ele veste ali hoje; as outras roupas chegam pelas missões (app/src/lib/roupas.ts) */
const PARTES: { id: Parte; nome: string; tem: string; foto?: string; tracos?: string[] }[] = [
  { id: "corpo", nome: "Corpo", tem: "Ele inteiro", tracos: ["M12 7.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z", "M7 10.4h10M9.6 10.4 10 15l-.6 6M14.4 10.4 14 15l.6 6M10 15h4"] },
  { id: "cabeca", nome: "Cabeça", tem: "Bonés em breve", tracos: ["M3 15.2v-1.7a6.9 6.9 0 0 1 13.8 0v1.7", "M3 15.2h13.8c2.7 0 4.6 1 5 2.8-1.6-.7-3.3-.9-5-.9H4.7A1.7 1.7 0 0 1 3 15.2z", "M9.9 6.6c-1.9 2-2.8 4.8-2.8 8.6M9.9 6.6V5.4"] },
  { id: "tronco", nome: "Tronco", tem: "Camisetas em breve", tracos: ["M8.5 4 3.5 7l1.8 4 2.2-1v9.5h9V10l2.2 1 1.8-4-5-3a3.5 3.5 0 0 1-7 0z"] },
  { id: "pernas", nome: "Pernas", tem: "Shorts verde", foto: shorts },
  { id: "pes", nome: "Pés", tem: "Tênis branco", foto: tenis },
];

const FATOS = [
  { nome: "O nome é você quem dá", info: "O app pergunta logo na primeira vez. Dá para trocar depois." },
  { nome: "Os outfits também", info: "No provador, peça por peça. As próximas roupas chegam em breve, pelas missões." },
  { nome: "E ele sai na foto", info: "Escolha a pose: a câmera do app põe o mascote ao seu lado, e a foto vai para a sua publicação." },
];

const economiaDeDados = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

export function MascotePromo() {
  const palco = useRef<HTMLDivElement>(null), quadro = useRef<HTMLIFrameElement>(null);
  const [situacao, setSituacao] = useState<"foto" | "carregando" | "pronto" | "erro">("foto");
  const [parte, setParte] = useState<Parte>("corpo");
  const chamar = () => setSituacao((s) => (s === "foto" ? "carregando" : s));

  useEffect(() => {
    if (!palco.current || economiaDeDados()) return;
    const olho = new IntersectionObserver(([e]) => { if (e.isIntersecting) { chamar(); olho.disconnect(); } }, { rootMargin: "500px 0px" });
    olho.observe(palco.current);
    return () => olho.disconnect();
  }, []);

  /* a página do mascote avisa quando está pronta; se não avisar em 30 s (sem internet, sem 3D), fica a foto */
  useEffect(() => {
    if (situacao !== "carregando") return;
    const ouvir = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== quadro.current?.contentWindow) return;
      const tipo = e.data?.mascote3d?.tipo;
      if (tipo === "pronto" || tipo === "erro") setSituacao(tipo);
    };
    const prazo = setTimeout(() => setSituacao("erro"), 30000);
    addEventListener("message", ouvir);
    return () => { clearTimeout(prazo); removeEventListener("message", ouvir); };
  }, [situacao]);

  useEffect(() => {
    if (situacao === "pronto") quadro.current?.contentWindow?.postMessage({ paraMascote3d: { foco: parte } }, location.origin);
  }, [parte, situacao]);

  const atual = PARTES.find((p) => p.id === parte)!;
  const legenda = situacao === "erro" ? "O 3D não carregou. Esta é a foto dele."
    : situacao === "carregando" ? "Carregando o 3D"
    : situacao === "foto" ? "Toque numa parte do corpo para ver em 3D"
    : parte === "corpo" ? "Arraste para girar ou toque nele" : `${atual.nome}: ${atual.tem.toLowerCase()}`;

  return (
    <section className="mascote" id="mascote" aria-labelledby="mascote-titulo">
      <div className="wrap">
        <div className="mascote-grade">
          <div className="mascote-texto">
            <TituloLimpo id="mascote-titulo" linha1="O seu mascote," linha2="do seu jeito." mao="jeito" />
            <p>No RONDO, cada pessoa cria o seu mascote em 3D. Ele mora no seu perfil, já de shorts e tênis, pronto para trocar de outfit.</p>
            <Btn href={APP_CRIAR}>Criar o meu mascote <span className="arrow">→</span></Btn>
          </div>

          <figure className="mascote-figura">
            <div ref={palco} className="mascote-palco" data-parte={situacao === "pronto" ? parte : "corpo"}>
              <span className="mascote-piso" aria-hidden="true" />
              {situacao !== "pronto" ? <img src={naPose} width={760} height={1200} alt="O mascote do RONDO sorrindo, com um braço mostrando o bíceps e a outra mão na cintura. Ele tem cabelo cacheado e usa shorts verde e tênis branco" loading="lazy" decoding="async" /> : null}
              {situacao === "carregando" || situacao === "pronto"
                ? <iframe ref={quadro} src={MASCOTE_3D} title="O mascote do RONDO em 3D" className={situacao === "pronto" ? "" : "is-esperando"} tabIndex={situacao === "pronto" ? 0 : -1} aria-hidden={situacao !== "pronto"} />
                : null}
            </div>
            <figcaption aria-live="polite">{legenda}</figcaption>
          </figure>

          <div className="mascote-partes" role="group" aria-label="Ver o mascote de perto">
            {PARTES.map((p) => (
              <button key={p.id} type="button" aria-pressed={parte === p.id} disabled={situacao === "erro"} onClick={() => { setParte(p.id); chamar(); }}>
                <span className="mascote-peca" aria-hidden="true">
                  {p.foto
                    ? <img src={p.foto} width={480} height={480} alt="" loading="lazy" decoding="async" />
                    : <svg viewBox="0 0 24 24">{p.tracos!.map((d) => <path key={d} d={d} />)}</svg>}
                </span>
                <span className="mascote-nome"><b>{p.nome}</b><small>{p.tem}</small></span>
              </button>
            ))}
          </div>
        </div>

        <dl className="mascote-fatos">
          {FATOS.map((f) => <div key={f.nome}><dt>{f.nome}</dt><dd>{f.info}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}
