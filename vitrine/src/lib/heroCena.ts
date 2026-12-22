import fotoUrl from "../assets/cenas/hero-oculos.webp";
import mascaraUrl from "../assets/cenas/hero-oculos-mascara.webp";

/* A cena viva da primeira tela (pedido do dono, 2026-12-22): clarões de luz atrás do rapaz e ele se desfazendo no cursor,
   igual ao RONDIN do app (app/src/componentes/Orbe.web.tsx). Tudo num canvas só, em WebGL2, em duas passadas:
   1. o fundo com os clarões e, por cima, a foto. A silhueta (hero-oculos-mascara, scripts/gerar-mascara-hero.py) faz a luz
      passar ATRÁS dele; quando um clarão acende, o contorno e os óculos do lado dele também acendem.
   2. os pontos. A foto é uma grade de quadradinhos; os que ficam perto do cursor viram pontos verdes, fogem dele com um
      redemoinho leve, e cada um volta ao lugar no seu ritmo (as mesmas contas do RONDIN).
   Sem WebGL2, o canvas não aparece e fica a foto parada do CSS (cenas.css). Para quem pede menos movimento no sistema, a cena
   é desenhada uma vez só, com a luz acesa e parada. Fora da tela ou com a aba escondida, o laço para. */

const FOTO_L = 1536, FOTO_A = 1024;
const MAX_CLAROES = 3;

const QUAD = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const COMUM = `#version 300 es
precision highp float;
uniform vec2 uTela;            // o canvas, em px de CSS
uniform vec4 uFoto;            // onde a foto está: x, y, largura, altura
uniform vec2 uGrade;           // colunas e linhas de pontos
uniform float uT;
uniform vec4 uClarao[${MAX_CLAROES}];   // x, y, força, semente
uniform sampler2D uImg, uMasc, uSolto;
float acaso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

const CENA = `${COMUM}
uniform float uDpr;
out vec4 cor;
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
}
float nevoa(vec2 p) { return ruido(p) * .6 + ruido(p * 2.3 + 7.) * .28 + ruido(p * 5.1 + 3.) * .12; }
const vec3 VERDE = vec3(.10, .62, .27);
const vec3 CLARO = vec3(.80, 1., .84);
void main() {
  vec2 px = vec2(gl_FragCoord.x / uDpr, uTela.y - gl_FragCoord.y / uDpr);
  float un = uFoto.w;                                      // tudo é medido em alturas da foto: igual em qualquer tela
  vec2 meio = vec2(uFoto.x + uFoto.z * .5, uFoto.y + uFoto.w * .34);
  vec2 q = (px - meio) / un;
  float fumo = nevoa(q * 2.6 + vec2(uT * .035, -uT * .05));

  /* a luz de sempre: uma contraluz verde, baixa, atrás da cabeça e dos ombros */
  vec3 luz = VERDE * exp(-dot(q * vec2(1.25, 1.5), q * vec2(1.25, 1.5)) * 3.6) * (.16 + .30 * fumo);
  float contorno = .0;

  /* os clarões: um miolo claro, um halo largo na fumaça, raios que saem dele e um risco de lente na horizontal */
  for (int i = 0; i < ${MAX_CLAROES}; i++) {
    float f = uClarao[i].z;
    if (f < .002) continue;
    vec2 d = (px - uClarao[i].xy) / un;
    float r = length(d);
    float ang = atan(d.y, d.x);
    float raios = pow(ruido(vec2(ang * 3.2 + uClarao[i].w, uClarao[i].w)), 2.2) * exp(-r * 2.4) * smoothstep(.0, .22, r);
    float halo = exp(-r * r * 7.) * (.35 + .9 * fumo);
    float miolo = exp(-r * r * 90.);
    float risco = exp(-abs(d.y) * 95.) * exp(-abs(d.x) * 2.1);
    luz += f * 1.25 * (mix(VERDE, CLARO, .3) * halo * .85 + VERDE * raios * .6 + CLARO * miolo * .9 + mix(VERDE, CLARO, .55) * risco * .55);
    contorno += f * exp(-r * 1.7);
  }

  /* a luz se apaga antes de chegar no título: o texto se lê igual com ou sem clarão */
  luz *= 1. - .82 * smoothstep(.40, .60, px.y / uTela.y);

  /* o rapaz na frente da luz */
  vec2 uv = (px - uFoto.xy) / uFoto.zw;
  float dentro = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  vec3 foto = texture(uImg, uv).rgb * dentro;
  float silhueta = texture(uMasc, vec2(clamp(uv.x, 0., 1.), min(uv.y, 1.))).r * step(0., uv.y);

  /* onde ele se desfaz: cada quadradinho encolhe num ponto redondo antes de sair do lugar */
  vec2 celula = uv * uGrade;
  float k = dentro > .5 ? texelFetch(uSolto, ivec2(celula), 0).r : 0.;
  float solta = .3 * acaso(floor(celula));                 // cada um na sua hora: a borda do buraco esfarela, sem desenhar a grade
  float raio = mix(.78, 0., smoothstep(.02 + solta * .5, .22 + solta, k));
  float dist = length(fract(celula) - .5);
  float inteiro = k < .004 ? 1. : 1. - smoothstep(raio - .1, raio + .1, dist);

  /* em pé a foto acaba no meio da tela: o peito some no preto, sem corte seco */
  if (uFoto.y + uFoto.w < uTela.y) foto *= 1. - smoothstep(.62, .97, uv.y);
  foto *= 1. + contorno * 1.5;                             // o clarão acende o contorno, a pele e os óculos
  vec3 c = luz * (1. - silhueta * inteiro) + foto * inteiro;
  c += (acaso(px + fract(uT)) - .5) / 255. * 1.5;          // um grão mínimo: o degradê no escuro não faz faixas
  cor = vec4(1. - exp(-c * 1.25), 1.);
}`;

const PONTOS = `${COMUM}
uniform float uDpr, uAlcance;
layout(location = 0) in float aCelula;
out vec4 vCor;
void main() {
  int cols = int(uGrade.x), n = int(aCelula);
  ivec2 cel = ivec2(n % cols, n / cols);
  vec4 s = texelFetch(uSolto, cel, 0);                     // o quanto está solto, a direção da fuga e o acaso do ponto
  float k = s.r;
  if (k < .004) { gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 0.; vCor = vec4(0.); return; }
  float e = k * k * (3. - 2. * k), a = s.a;
  vec2 uv = (vec2(cel) + .5) / uGrade;
  float giro = a * 6.2832 + uT * .6 * (a * 3.4 - 1.4);
  float longe = .35 + fract(a * 7.31) * .75;
  vec2 p = uFoto.xy + uv * uFoto.zw + (s.gb * (.1 + .95 * fract(a * 23.1)) + vec2(cos(giro), sin(giro)) * longe * .5) * uAlcance * e;   // cada um foge até um ponto: o miolo não fica vazio
  gl_Position = vec4(p.x / uTela.x * 2. - 1., 1. - p.y / uTela.y * 2., 0., 1.);
  vec3 foto = texture(uImg, uv).rgb;
  float claro = max(foto.r, max(foto.g, foto.b));
  float aceso = smoothstep(.03, .5, claro);
  float cel1 = uFoto.z / uGrade.x;
  float faisca = step(.93, fract(a * 13.7));               // alguns pontos brilham mais, como os da frente do RONDIN
  gl_PointSize = cel1 * (.42 + .4 * fract(a * 3.3) + .3 * aceso + .75 * faisca) * 2. * uDpr;
  vec3 verde = mix(vec3(.055, .34, .15), vec3(.18, .86, .42), clamp(aceso * 1.1 + faisca * .7, 0., 1.));
  vCor = vec4(verde + foto * .35, smoothstep(.004, .16, k) * (.5 + .3 * aceso + .35 * faisca));
}`;

const PONTO_COR = `#version 300 es
precision highp float;
in vec4 vCor; out vec4 cor;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = (1. - smoothstep(.3, .46, d)) + .22 * pow(max(0., 1. - d), 2.);   // o ponto e o brilho em volta
  cor = vec4(vCor.rgb * vCor.a * a, 0.);
}`;

const carregar = (url: string) => new Promise<HTMLImageElement>((ok, erro) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = erro; i.src = url;
});

/* onde a foto fica, igual ao fundo do CSS (cenas.css): no computador cobre a tela; em pé, 58% da altura, embaixo do menu */
function lugarDaFoto(l: number, a: number, menu: number) {
  if (l <= 960 || l / a <= .8) {
    const h = a * .58, w = h * FOTO_L / FOTO_A;
    return { x: (l - w) / 2, y: menu, w, h };
  }
  const s = Math.max(l / FOTO_L, a / FOTO_A), w = FOTO_L * s, h = FOTO_A * s;
  return { x: (l - w) / 2, y: (a - h) * .12, w, h };
}

/* liga a cena no canvas; devolve a função que desliga. `pronta` é chamada quando o primeiro quadro está na tela */
export function ligarCena(canvas: HTMLCanvasElement, pronta: () => void): () => void {
  const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return () => {};
  let vivo = true, desligar = () => {};
  Promise.all([carregar(fotoUrl), carregar(mascaraUrl)])
    .then(([foto, mascara]) => { if (vivo) desligar = montar(canvas, gl, foto, mascara, parado, pronta); })
    .catch(() => { /* sem a cena, fica a foto do CSS */ });
  return () => { vivo = false; desligar(); };
}

function montar(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, foto: HTMLImageElement, mascara: HTMLImageElement, parado: boolean, pronta: () => void) {
  const programa = (v: string, f: string) => {
    const p = gl.createProgram()!;
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, fonte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "programa");
    const u = (n: string) => gl.getUniformLocation(p, n);
    return { p, tela: u("uTela"), foto: u("uFoto"), grade: u("uGrade"), t: u("uT"), clarao: u("uClarao"), img: u("uImg"), masc: u("uMasc"), solto: u("uSolto"), dpr: u("uDpr"), alcance: u("uAlcance") };
  };
  const cena = programa(QUAD, CENA), pontos = programa(PONTOS, PONTO_COR);

  const textura = (unidade: number, filtro: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
    return t;
  };
  const tImg = textura(0, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foto);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const tMasc = textura(1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mascara);
  const tSolto = textura(2, gl.NEAREST);
  const buffer = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
  const vazio = gl.createVertexArray();

  /* o tamanho e a grade: refeitos quando a tela muda */
  let L = 0, A = 0, dpr = 1, alcance = 100;
  let f = { x: 0, y: 0, w: 1, h: 1 };
  let cols = 1, lins = 1, total = 0;
  let cels = new Float32Array(0), estado = new Float32Array(4);   // por ponto: solto (0 a 1), fuga x, fuga y, acaso
  let mexendo = false;
  const rascunho = document.createElement("canvas");
  const medir = () => {
    const l = canvas.clientWidth, a = canvas.clientHeight;
    if (!l || !a || (l === L && a === A)) return;
    L = l; A = a; dpr = Math.min(l > 960 ? 1.5 : 2, devicePixelRatio || 1);
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
    const menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 68;
    f = lugarDaFoto(L, A, menu);
    alcance = Math.min(f.h * .2, 210);
    cols = Math.max(150, Math.min(340, Math.round(f.w / 4.6))); lins = Math.round(cols * FOTO_A / FOTO_L);
    rascunho.width = cols; rascunho.height = lins;
    const c = rascunho.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(mascara, 0, 0, cols, lins);
    const m = c.getImageData(0, 0, cols, lins).data;
    estado = new Float32Array(cols * lins * 4);
    const lista: number[] = [];
    let semente = 11;
    for (let i = 0; i < cols * lins; i++) {
      semente = (semente * 16807) % 2147483647;
      estado[i * 4 + 3] = semente / 2147483647;
      if (m[i * 4] > 6) lista.push(i);
    }
    cels = new Float32Array(lista); total = lista.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, cels, gl.STATIC_DRAW);
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, lins, 0, gl.RGBA, gl.FLOAT, estado);
    mexendo = false;
  };

  /* o cursor (ou o dedo). O caminho entre dois quadros conta inteiro: um gesto rápido não deixa falhas */
  let cx = -9999, cy = -9999, ax = -9999, ay = -9999, soltarEm = 0;
  const aoMover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !soltarEm) return;
    const r = canvas.getBoundingClientRect();
    if (e.clientY > r.bottom) { cx = -9999; return; }
    cx = e.clientX - r.left; cy = e.clientY - r.top;
  };
  /* no toque: encostar no rapaz já desfaz, e fica um instante mesmo num toque rápido */
  const aoTocar = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    const r = canvas.getBoundingClientRect();
    cx = ax = e.clientX - r.left; cy = ay = e.clientY - r.top; soltarEm = Infinity;
  };
  const aoSoltar = (e: PointerEvent) => { if (e.pointerType !== "mouse" && soltarEm) soltarEm = performance.now() + 380; };
  const aoSair = () => { cx = -9999; };

  const mover = (dt: number) => {
    const com = cx > -999;
    if (!com && !mexendo) return;
    const ix = ax > -999 && com ? ax : cx, iy = ax > -999 && com ? ay : cy;
    const sx = cx - ix, sy = cy - iy, s2 = sx * sx + sy * sy;
    const lc = f.w / cols, la = f.h / lins;
    let maior = 0;
    for (let j = 0; j < total; j++) {
      const i = cels[j], o = i * 4, k = estado[o];
      let perto = 0, dx = 0, dy = 0, d = 0;
      if (com) {
        const px = f.x + ((i % cols) + .5) * lc, py = f.y + (Math.floor(i / cols) + .5) * la;
        const u = s2 > 0 ? Math.max(0, Math.min(1, ((px - ix) * sx + (py - iy) * sy) / s2)) : 0;
        dx = px - (ix + sx * u); dy = py - (iy + sy * u);
        d = dx * dx + dy * dy;
        if (d < alcance * alcance) { d = Math.sqrt(d); perto = 1 - d / alcance; }
      }
      if (!perto && k === 0) continue;
      const vel = 1.6 + estado[o + 3] * 3.4;               // cada ponto no seu ritmo, como no RONDIN
      let n = k + (perto - k) * Math.min(1, dt * vel * (perto > k ? 3 : .55));
      if (perto) {                                         // foge do cursor; de volta, guarda a última direção
        const g = Math.min(1, dt * 9), q = d > .01 ? 1 / d : 0;
        estado[o + 1] += (dx * q - estado[o + 1]) * (k < .02 ? 1 : g);
        estado[o + 2] += (dy * q - estado[o + 2]) * (k < .02 ? 1 : g);
      } else if (n < .004) n = 0;
      estado[o] = n;
      if (n > maior) maior = n;
    }
    ax = cx; ay = cy;
    mexendo = maior > 0;
    gl.activeTexture(gl.TEXTURE2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, lins, gl.RGBA, gl.FLOAT, estado);
  };

  /* os clarões: um de cada vez, a cada 1,6 a 3,6 s, alternando os lados. Sobem em 0,16 s e se apagam devagar: é luz de
     estúdio, não pisca-pisca (bem abaixo de 3 por segundo, o limite seguro para quem tem epilepsia fotossensível) */
  type Clarao = { u: number; v: number; nasce: number; forca: number; dura: number; semente: number };
  const claroes: Clarao[] = [];
  const valores = new Float32Array(MAX_CLAROES * 4);
  const LUGARES = [[.2, .47], [.79, .4], [.3, .16], [.71, .15], [.86, .56], [.13, .3]];
  let proximo = .5, vez = 0;
  const acender = (t: number) => {
    if (t >= proximo) {
      const [u, v] = LUGARES[vez++ % LUGARES.length];
      if (claroes.length >= MAX_CLAROES) claroes.shift();
      /* em pé, a tela só mostra o meio da foto: os clarões vêm para perto dele */
      const aperto = Math.min(1, L / f.w * 1.05);
      claroes.push({ u: .5 + (u - .5 + (Math.random() - .5) * .08) * aperto, v: v + (Math.random() - .5) * .08, nasce: t, forca: .7 + Math.random() * .5, dura: .5 + Math.random() * .45, semente: Math.random() * 50 });
      proximo = t + 1.6 + Math.random() * 2;
    }
    valores.fill(0);
    claroes.forEach((c, i) => {
      const i0 = t - c.nasce, sobe = Math.min(1, i0 / .16);
      valores.set([f.x + c.u * f.w, f.y + c.v * f.h, c.forca * sobe * sobe * (3 - 2 * sobe) * Math.exp(-Math.max(0, i0 - .16) / c.dura), c.semente], i * 4);
    });
  };

  const usar = (p: typeof cena, t: number) => {
    gl.useProgram(p.p);
    gl.uniform2f(p.tela, L, A); gl.uniform4f(p.foto, f.x, f.y, f.w, f.h); gl.uniform2f(p.grade, cols, lins);
    gl.uniform1f(p.t, t); gl.uniform4fv(p.clarao, valores); gl.uniform1f(p.dpr, dpr); gl.uniform1f(p.alcance, alcance);
    gl.uniform1i(p.img, 0); gl.uniform1i(p.masc, 1); gl.uniform1i(p.solto, 2);
  };
  const pintar = (t: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND); gl.bindVertexArray(vazio); usar(cena, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (mexendo) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao); usar(pontos, t); gl.drawArrays(gl.POINTS, 0, total);
    }
  };

  let id = 0, antes = 0, relogio = 0, naTela = true, avisou = false;
  const quadro = (agora: number) => {
    id = 0;
    const dt = Math.min(.05, antes ? (agora - antes) / 1000 : .016);
    antes = agora; relogio += dt;
    medir();
    if (soltarEm && agora > soltarEm) { soltarEm = 0; cx = -9999; }
    mover(dt); acender(relogio); pintar(relogio);
    if (!avisou) { avisou = true; pronta(); }
    seguir();
  };
  const seguir = () => { if (!id && naTela && !document.hidden) id = requestAnimationFrame(quadro); };
  const parar = () => { cancelAnimationFrame(id); id = 0; antes = 0; };

  const parada = () => {   // menos movimento: uma imagem só, com duas luzes acesas
    medir();
    valores.fill(0);
    valores.set([f.x + .24 * f.w, f.y + .4 * f.h, .42, 3], 0); valores.set([f.x + .77 * f.w, f.y + .34 * f.h, .34, 9], 4);
    pintar(4); pronta();
  };

  const io = new IntersectionObserver(([e]) => { naTela = e.isIntersecting; if (naTela) seguir(); else parar(); });
  const ro = new ResizeObserver(() => { if (parado) parada(); });
  const aoEsconder = () => { if (document.hidden) parar(); else seguir(); };
  const aoPerder = (e: Event) => { e.preventDefault(); parar(); canvas.style.visibility = "hidden"; };   // a foto do CSS assume
  canvas.addEventListener("webglcontextlost", aoPerder);
  if (parado) ro.observe(canvas);
  else {
    io.observe(canvas);
    document.addEventListener("visibilitychange", aoEsconder);
    addEventListener("pointermove", aoMover, { passive: true });
    addEventListener("pointerdown", aoTocar, { passive: true });
    addEventListener("pointerup", aoSoltar, { passive: true });
    addEventListener("pointercancel", aoSoltar, { passive: true });
    document.documentElement.addEventListener("pointerleave", aoSair);
    seguir();
  }
  return () => {
    parar(); io.disconnect(); ro.disconnect();
    canvas.removeEventListener("webglcontextlost", aoPerder);
    document.removeEventListener("visibilitychange", aoEsconder);
    removeEventListener("pointermove", aoMover); removeEventListener("pointerdown", aoTocar);
    removeEventListener("pointerup", aoSoltar); removeEventListener("pointercancel", aoSoltar);
    document.documentElement.removeEventListener("pointerleave", aoSair);
    [tImg, tMasc, tSolto].forEach((t) => gl.deleteTexture(t));
    gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); gl.deleteVertexArray(vazio);
    gl.deleteProgram(cena.p); gl.deleteProgram(pontos.p);
  };
}
