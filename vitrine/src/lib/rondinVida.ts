/* O jeito de o RONDIN se mexer (desde 2026-12-21, pedido do dono: o RONDIN virou uma bolinha verde-escura com dois olhinhos,
   inspirada numa animação que ele mandou). Só a conta, sem desenho: components/RondinBola.tsx pinta o resultado.
   É a mesma conta do app (app/src/lib/rondinVida.ts): mudar lá é mudar aqui também.
   Medidas numa caixa de 100 x 100, com a bola no meio e raio RAIO_BOLA.
   - parado, ele flutua devagar, olha em volta (os olhos pulam de um ponto a outro, como olhar de verdade) e pisca;
   - de vez em quando nascem faíscas de luz ao lado dele, e ele olha para elas;
   - falando, a bola estica e encolhe no ritmo da voz e os olhos apertam um pouco, como quem sorri;
   - ouvindo, olha para a frente; pensando, olha para cima, de lado;
   - um toque achata a bola, que volta como mola, e solta um punhado de faíscas e uma onda em volta. */
/* o que o RONDIN está fazendo (no app vem de lib/orbe.ts; o site só usa o 'quieto') */
export type EstadoOrbe = 'quieto' | 'ouvindo' | 'pensando' | 'falando';

export const RAIO_BOLA = 31;

export type Faisca = { x: number; y: number; r: number; a: number };
export type Anel = { r: number; a: number };
export type Pose = {
  y: number;                 // o quanto a bola sobe ou desce (flutuar)
  sx: number; sy: number;    // esticar e achatar
  olhoX: number; olhoY: number;   // para onde olha (-1 a 1)
  abertura: number;          // 1 = olhos abertos, perto de 0 = piscando
  halo: number;              // a luz em volta (0 a 1)
  faiscas: Faisca[];
  aneis: Anel[];
};

export const POSE_PARADA: Pose = { y: 0, sx: 1, sy: 1, olhoX: 0, olhoY: 0, abertura: 1, halo: 0.4, faiscas: [], aneis: [] };

type FaiscaViva = { nasce: number; vida: number; x: number; y: number; dx: number; dy: number; r: number };

export type Entrada = {
  estado: EstadoOrbe;
  nivel: number;                         // a força da voz agora (0 a 1)
  mira?: { x: number; y: number } | null; // para onde o cursor puxa o olhar (-1 a 1), se puxa
};

export function criarVida(semente = 7) {
  let s = semente;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let gx = 0, gy = 0, alvoX = 0, alvoY = 0, proxOlhar = 0.8;
  let olharFaiscaAte = -1;
  let piscaEm = 1.6 + rnd() * 2, piscaDupla = false;
  let mola = 0, molaV = 0;
  let proxFaisca = 2.2 + rnd() * 3;
  const faiscas: FaiscaViva[] = [];
  const aneis: number[] = [];
  let t = 0;

  const grupo = (angulo: number, quantas: number, longe: number) => {
    const cx = 50 + Math.cos(angulo) * longe, cy = 50 + Math.sin(angulo) * longe;
    for (let i = 0; i < quantas; i += 1) {
      const a = rnd() * Math.PI * 2, d = rnd() * 4.5;
      faiscas.push({
        nasce: t + i * 0.07, vida: 0.9 + rnd() * 0.6, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d,
        dx: Math.cos(angulo) * (3 + rnd() * 5) + Math.cos(a) * 2, dy: Math.sin(angulo) * (3 + rnd() * 5) + Math.sin(a) * 2 - 1.5,
        r: 1.6 + rnd() * 2.6,
      });
    }
    return { x: (cx - 50) / longe, y: (cy - 50) / longe };
  };

  return {
    /* faíscas num lado (ângulo em radianos, 0 = à direita), e ele olha para elas */
    faiscas(angulo: number, quantas = 5) {
      const dir = grupo(angulo, quantas, 46);
      alvoX = dir.x * 0.95; alvoY = dir.y * 0.7; olharFaiscaAte = t + 1.2;
    },
    /* olhar para um ponto por um tempo (segundos) */
    olhar(x: number, y: number, por = 1) { alvoX = x; alvoY = y; olharFaiscaAte = t + por; },
    /* piscar agora */
    piscar() { piscaEm = t; },
    /* um toque: a bola achata e volta como mola, com faíscas e uma onda */
    tocar(forte = true) {
      molaV += forte ? 9 : 4;
      aneis.push(t);
      if (forte) {
        const dir = grupo(rnd() * Math.PI * 2, 6, 44);
        alvoX = dir.x * 0.9; alvoY = dir.y * 0.7; olharFaiscaAte = t + 0.8;
      }
    },
    passo(dt: number, e: Entrada): Pose {
      t += dt;
      const nivel = Math.max(0, Math.min(1, e.nivel));
      /* para onde olhar */
      if (e.mira) { alvoX = e.mira.x; alvoY = e.mira.y; }
      else if (t < olharFaiscaAte) { /* segue olhando as faíscas */ }
      else if (e.estado === 'pensando') { alvoX = 0.55 + Math.sin(t * 3) * 0.08; alvoY = -0.65; }
      else if (e.estado === 'ouvindo' || e.estado === 'falando') {
        if (t > proxOlhar) { alvoX = (rnd() - 0.5) * 0.35; alvoY = (rnd() - 0.5) * 0.25; proxOlhar = t + 1.4 + rnd() * 2; }
      } else if (t > proxOlhar) {
        const centro = rnd() < 0.3;
        alvoX = centro ? 0 : (rnd() * 2 - 1) * 0.9;
        alvoY = centro ? 0 : (rnd() * 2 - 1) * 0.6;
        proxOlhar = t + 1.1 + rnd() * 2.4;
      }
      const k = Math.min(1, dt * 11);   // rápido, como o olho pula de um ponto a outro
      gx += (alvoX - gx) * k; gy += (alvoY - gy) * k;

      /* piscar: a cada 2 a 5 s, às vezes duas vezes seguidas */
      let abertura = 1;
      const p = (t - piscaEm) / 0.17;
      if (p >= 0 && p <= 1) abertura = 1 - Math.sin(Math.PI * p) * 0.94;
      else if (p > 1) {
        if (piscaDupla) { piscaDupla = false; piscaEm = t + 3.3 + rnd() * 3; }
        else if (rnd() < 0.22) { piscaDupla = true; piscaEm = t + 0.12; }
        else piscaEm = t + 2.2 + rnd() * 3;
      }

      /* as faíscas que nascem sozinhas, ao lado dele (como na animação que o dono mandou) */
      if (t > proxFaisca && !e.mira && e.estado !== 'falando') {
        const lado = rnd() < 0.5 ? 0 : Math.PI;
        const dir = grupo(lado + (rnd() - 0.5) * 1.3, 3 + Math.floor(rnd() * 3), 45);
        if (!e.mira) { alvoX = dir.x * 0.95; alvoY = dir.y * 0.7; olharFaiscaAte = t + 1.1; }
        proxFaisca = t + 4 + rnd() * 4.5;
      }

      /* a mola do toque */
      molaV += (-170 * mola - 11 * molaV) * dt;
      mola += molaV * dt;

      const falando = e.estado === 'falando';
      const respira = Math.sin(t * 1.6);
      const sx = (1 - 0.05 * nivel) * (1 + 0.1 * mola) * (1 + 0.012 * respira);
      const sy = (1 + 0.07 * nivel) * (1 - 0.1 * mola) * (1 - 0.012 * respira);
      if (falando) abertura *= 1 - 0.28 * nivel;

      const vivas: Faisca[] = [];
      for (let i = faiscas.length - 1; i >= 0; i -= 1) {
        const f = faiscas[i];
        const q = (t - f.nasce) / f.vida;
        if (q > 1) { faiscas.splice(i, 1); continue; }
        if (q < 0) continue;
        const sobe = 1 - (1 - q) * (1 - q);
        vivas.push({ x: f.x + f.dx * sobe, y: f.y + f.dy * sobe, r: f.r * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, q * 1.4))), a: Math.sin(Math.PI * q) });
      }
      const ondas: Anel[] = [];
      for (let i = aneis.length - 1; i >= 0; i -= 1) {
        const q = (t - aneis[i]) / 0.75;
        if (q > 1) { aneis.splice(i, 1); continue; }
        ondas.push({ r: RAIO_BOLA + 2 + (48 - RAIO_BOLA) * (1 - (1 - q) * (1 - q)), a: 0.55 * (1 - q) });
      }

      return {
        y: (falando ? 0.5 : 1.5) * Math.sin(t * 1.7) - 2.2 * nivel,
        sx, sy, olhoX: gx, olhoY: gy, abertura,
        halo: 0.38 + 0.4 * nivel + (e.estado === 'ouvindo' ? 0.12 : 0),
        faiscas: vivas, aneis: ondas,
      };
    },
  };
}
