/* Um mascotinho de treino: a folha (assets/mascotes/mascotes.webp) entra como fundo e a célula certa é escolhida pela
   posição (estilo em styles/recompensas.css, .masc). Desde 2026-12-21 não há loja: o site só mostra os mascotes das missões. */
import { FOLHA } from "../data/mascotes";
import { vars } from "../lib/util";

export function Mascote({ linha, coluna, rotulo, className = "" }: { linha: number; coluna: number; rotulo?: string; className?: string }) {
  return (
    <span
      className={`masc ${className}`.trim()} role={rotulo ? "img" : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}
      style={vars({ "--mx": `${(coluna / (FOLHA.colunas - 1)) * 100}%`, "--my": `${(linha / (FOLHA.linhas - 1)) * 100}%` })}
    />
  );
}
