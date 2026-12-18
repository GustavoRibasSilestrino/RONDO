/* A cor de cada mascote e as contas de cor para pintar a janela de compra com ela (desde 2026-12-18, pedido do dono: a compra
   no mesmo desenho da tela do mascote do app). Cópia de app/src/lib/mascotes.ts (COR, corDoMascote) e app/src/lib/cor.ts
   (misturar, contraste) e da paleta do cartão de app/src/telas/perfil/TelaMascote.tsx: mudou lá, mude aqui. */

/* a cor de destaque de cada mascote: a da roupa dele (o chapéu, a fantasia, a armadura), não a do pelo */
const COR: Record<string, string> = {
  "0-0": "#e8742a", "0-2": "#d33a3a", "0-3": "#d21d22", "0-4": "#2443cc", "0-5": "#862bd1", "0-6": "#f5d34a", "0-7": "#d42229",
  "0-8": "#c98a2b", "0-9": "#8429c5", "0-10": "#4a8fe0", "0-11": "#5fbf1c", "0-12": "#8720af",
  "1-0": "#f5d020", "1-1": "#3e3ca4", "1-2": "#cf353d", "1-3": "#f69b27", "1-4": "#8e9bc7", "1-5": "#7fc719", "1-7": "#8128c4",
  "1-8": "#c0181d", "1-9": "#7b8ba3", "1-10": "#ec5fa6", "1-11": "#2449b9", "1-12": "#2546c8", "1-13": "#1e9a3a",
  "2-0": "#f0bc20", "2-1": "#e3b53a", "2-2": "#8532c3", "2-4": "#f05a1a", "2-5": "#a325d6", "2-6": "#6c97d9", "2-7": "#6a2fc4",
  "2-8": "#e2a72a", "2-9": "#a3121a", "2-10": "#7a24b8", "2-11": "#e8453c", "2-12": "#ca1f23", "2-13": "#6b7280",
  "3-0": "#d0451b", "3-1": "#842cc5", "3-3": "#e0b020", "3-4": "#ee6fa0", "3-6": "#5fb4e0", "3-7": "#3a44c0", "3-8": "#7d35c0",
  "3-9": "#c41e24", "3-10": "#d977e8", "3-11": "#283a9e", "3-13": "#d1234f",
  "4-0": "#7a2fc2", "4-1": "#d9a21f", "4-2": "#f2b81f", "4-3": "#f7d73a", "4-4": "#d22a1c", "4-5": "#4a6ee0", "4-6": "#e936c8", "4-7": "#5a1e94",
};
export const corDoMascote = (chave: string, reserva: string): string => COR[chave] ?? reserva;

const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]): string => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
/* `t` de 0 (só a) a 1 (só b) */
export const misturar = (a: string, b: string, t: number): string => {
  const x = rgb(a), y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const linear = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminancia = (h: string): number => { const [r, g, b] = rgb(h).map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a: string, b: string): number => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/* as cores do cartão: a do mascote no meio e um tom mais fechado nas bordas de cima e de baixo (onde ficam o nome e a pílula).
   Texto branco se, escurecendo a borda até 42%, ele chegar a 4,5:1 (contando o vidro claro da pílula por cima); senão, escuro. */
export function paletaDoCartao(cor: string) {
  for (let t = 0.12; t <= 0.42; t += 0.02) {
    const borda = misturar(cor, "#000000", t);
    if (contraste("#ffffff", misturar(borda, "#ffffff", 0.16)) >= 4.5) {
      return { borda, texto: "#ffffff", texto2: "rgba(255,255,255,0.86)", vidro: "rgba(255,255,255,0.16)", traco: "rgba(255,255,255,0.6)" };
    }
  }
  return { borda: misturar(cor, "#000000", 0.04), texto: "#161616", texto2: "rgba(22,22,22,0.78)", vidro: "rgba(255,255,255,0.42)", traco: "rgba(22,22,22,0.32)" };
}
