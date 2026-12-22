import fotoUrl from "../assets/cenas/hero-oculos.webp";
import claraUrl from "../assets/cenas/hero-oculos-claro.webp";
import mascaraUrl from "../assets/cenas/hero-oculos-mascara.webp";

/* A cena viva da primeira tela (pedido do dono, 2026-12-22): o cursor é um pincel. Onde ele passa aparece a mesma foto no claro
   (hero-oculos-claro, encaixada ponto por ponto com a escura), e a tinta seca e some depois. Antes, no mesmo dia, o rapaz se
   desfazia em pontos verdes e havia clarões de luz no fundo: o dono trocou os dois. Num canvas só, em WebGL2, em duas passadas:
   1. a tinta: uma textura que guarda onde o pincel passou. Cada quadro seca um pouco o que havia e soma o traço novo, com
      as cerdas acompanhando a direção do gesto e a borda irregular.
   2. a cena: uma luz verde baixa e parada ATRÁS do rapaz (a silhueta é hero-oculos-mascara, de scripts/gerar-mascara-hero.py),
      a foto escura e, onde há tinta, a clara. Em volta do texto e do menu a clara escurece, para o título continuar legível.
   Só desenha enquanto algo muda; depois descansa. Sem WebGL2, o canvas não aparece e fica a foto parada do CSS (cenas.css).
   Para quem pede menos movimento no sistema, a cena é uma imagem só, sem o pincel. */

const FOTO_L = 1536, FOTO_A = 1024;
const SECA = 2.4;        // em quantos segundos uma pincelada some
const DESCANSO = 2800;   // sem gesto por este tempo (ms), já secou tudo: o laço para

const QUAD = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const COMUM = `#version 300 es
precision highp float;
uniform vec2 uTela;            // o canvas, em px de CSS
uniform vec2 uAlvo;            // o que está sendo desenhado (canvas ou textura da tinta), em px dele
uniform sampler2D uTinta;
out vec4 cor;
float acaso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y);
}
vec2 aqui() { return vec2(gl_FragCoord.x, uAlvo.y - gl_FragCoord.y) / uAlvo * uTela; }
`;

const TINTA = `${COMUM}
uniform vec2 uDe, uAte, uRumo; // o trecho do gesto neste quadro e a direção dele
uniform float uRaio, uSeca, uPinta;
void main() {
  vec2 px = aqui();
  float m = max(0., texture(uTinta, gl_FragCoord.xy / uAlvo).r - uSeca);
  if (uPinta > .5) {
    vec2 s = uAte - uDe;
    float t = clamp(dot(px - uDe, s) / max(dot(s, s), .0001), 0., 1.);
    vec2 v = px - (uDe + s * t);
    float d = length(v) / uRaio;
    if (d < 1.) {
      float lado = dot(v, vec2(-uRumo.y, uRumo.x)) / uRaio, longo = dot(px, uRumo) / uRaio;
      float cerdas = ruido(vec2(lado * 15. + 40., longo * .7)) * .65 + ruido(vec2(lado * 34. + 90., longo * 1.3)) * .35;
      float borda = .70 + .30 * ruido(vec2(lado * 7. + 20., longo * 1.6));
      float traco = 1. - smoothstep(borda - .12, borda, d);
      traco *= mix(1., smoothstep(.22, .62, cerdas), smoothstep(.40, .95, d));   // no meio cobre tudo; na borda, só as cerdas
      m = max(m, traco);
    }
  }
  cor = vec4(m, 0., 0., 1.);
}`;

const CENA = `${COMUM}
uniform vec4 uFoto;            // onde a foto está: x, y, largura, altura
uniform vec4 uTexto;           // a caixa do texto: esquerda, topo, direita, pé
uniform float uMenu;
uniform sampler2D uImg, uMasc, uClara;
float nevoa(vec2 p) { return ruido(p) * .6 + ruido(p * 2.3 + 7.) * .28 + ruido(p * 5.1 + 3.) * .12; }
const vec3 VERDE = vec3(.10, .62, .27);
void main() {
  vec2 px = aqui();
  vec2 uv = (px - uFoto.xy) / uFoto.zw;
  float emPe = uFoto.y + uFoto.w < uTela.y ? 1. - smoothstep(.62, .97, uv.y) : 1.;   // em pé a foto some no preto, sem corte seco

  /* uma contraluz verde, baixa, atrás da cabeça e dos ombros; some antes do título */
  vec2 q = (px - vec2(uFoto.x + uFoto.z * .5, uFoto.y + uFoto.w * .34)) / uFoto.w;
  vec3 luz = VERDE * exp(-dot(q * vec2(1.25, 1.5), q * vec2(1.25, 1.5)) * 3.6) * (.16 + .30 * nevoa(q * 2.6 + vec2(.14, -.2)));
  luz *= 1. - .82 * smoothstep(.40, .60, px.y / uTela.y);
  float dentro = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  float silhueta = texture(uMasc, vec2(clamp(uv.x, 0., 1.), min(uv.y, 1.))).r * step(0., uv.y);
  vec3 c = luz * (1. - silhueta) + texture(uImg, uv).rgb * dentro * emPe;
  c = 1. - exp(-c * 1.25);

  /* a foto clara, onde há tinta. O grão do papel decide onde a tinta seca primeiro: ela some em falhas, não por igual */
  float m = texture(uTinta, gl_FragCoord.xy / uAlvo).r;
  if (m > .1) {
    float grao = ruido(px * .045) * .5 + ruido(px * .13 + 9.) * .3 + ruido(px * .42 + 5.) * .2;
    float tinta = smoothstep(.36, .46, m + (grao - .5) * .5);
    vec3 clara = texture(uClara, uv).rgb;
    float brilho = smoothstep(.30, .85, max(clara.r, max(clara.g, clara.b)));
    vec2 fora = max(max(uTexto.xy - px, px - uTexto.zw), 0.);
    float zona = max(1. - smoothstep(0., uFoto.w * .13, length(fora)), 1. - step(uMenu, px.y));
    clara *= mix(1., mix(.75, .14, brilho), zona) * emPe;
    c = mix(c, clara, tinta);
  }
  c += (acaso(px) - .5) / 255. * 1.5;                      // um grão mínimo: o degradê no escuro não faz faixas
  cor = vec4(c, 1.);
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
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return () => {};
  let vivo = true, desligar = () => {};
  Promise.all([carregar(fotoUrl), carregar(mascaraUrl)])
    .then(([foto, mascara]) => { if (vivo) desligar = montar(canvas, gl, foto, mascara, parado, pronta); })
    .catch(() => { /* sem a cena, fica a foto do CSS */ });
  return () => { vivo = false; desligar(); };
}

function montar(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, foto: HTMLImageElement, mascara: HTMLImageElement, parado: boolean, pronta: () => void) {
  const programa = (fonteCor: string) => {
    const p = gl.createProgram()!;
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, fonteCor]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, fonte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "programa");
    const lugares = new Map<string, WebGLUniformLocation | null>();
    const u = (n: string) => { if (!lugares.has(n)) lugares.set(n, gl.getUniformLocation(p, n)); return lugares.get(n)!; };
    return { p, u };
  };
  const cena = programa(CENA), pincel = programa(TINTA);

  const textura = (unidade: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const daImagem = (unidade: number, i: HTMLImageElement) => {
    const t = textura(unidade);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  };
  const texturas = [daImagem(0, foto), daImagem(1, mascara)];
  const tintas = [textura(3), textura(3)];                 // uma é lida enquanto a outra é escrita
  const quadroTinta = gl.createFramebuffer(), vazio = gl.createVertexArray();
  gl.bindVertexArray(vazio);

  let morto = false, temClara = false;
  /* a clara só é pedida com a primeira tela já no lugar, e só por quem vai usar o pincel */
  const pedirClara = () => carregar(claraUrl).then((i) => { if (!morto) { texturas.push(daImagem(2, i)); temClara = true; } }).catch(() => {});

  let L = 0, A = 0, tl = 1, ta = 1, raio = 100, menu = 68;
  let f = { x: 0, y: 0, w: 1, h: 1 };
  let caixa = [0, 0, 0, 0];
  const medir = () => {
    const l = canvas.clientWidth, a = canvas.clientHeight;
    if (!l || !a || (l === L && a === A)) return;
    L = l; A = a;
    const dpr = Math.min(l > 960 ? 1.5 : 2, devicePixelRatio || 1);
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
    menu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 68;
    f = lugarDaFoto(L, A, menu);
    raio = Math.min(f.h * .17, 165);
    const c = canvas.getBoundingClientRect(), partes = [...(canvas.parentElement?.querySelectorAll(".hero-texto > *") ?? [])].map((e) => e.getBoundingClientRect());
    caixa = partes.length
      ? [Math.min(...partes.map((r) => r.left)) - c.left, Math.min(...partes.map((r) => r.top)) - c.top, Math.max(...partes.map((r) => r.right)) - c.left, Math.max(...partes.map((r) => r.bottom)) - c.top]
      : [0, A * .58, L, A];
    tl = Math.ceil(L / 1.5); ta = Math.ceil(A / 1.5);
    gl.activeTexture(gl.TEXTURE3); gl.bindFramebuffer(gl.FRAMEBUFFER, quadroTinta); gl.clearColor(0, 0, 0, 1);
    for (const t of tintas) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tl, ta, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /* o gesto: o pincel persegue o cursor com um atraso curto, como tinta de verdade */
  let dentro = false, novo = true, cx = 0, cy = 0, x = 0, y = 0, rx = 1, ry = 0, gesto = -1e9, soltarEm = 0, sobra = 0;
  const em = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
  const encostar = (px: number, py: number) => { if (!dentro) novo = true; dentro = true; cx = px; cy = py; gesto = performance.now(); seguir(); };
  const aoSair = () => { if (dentro) { dentro = false; soltarEm = 0; gesto = performance.now(); seguir(); } };
  const aoMover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !soltarEm) return;
    const { px, py } = em(e);
    if (py > A) aoSair(); else encostar(px, py);
  };
  /* no toque: encostar já pinta, e o pincel fica um instante mesmo num toque rápido */
  const aoTocar = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    const { px, py } = em(e);
    if (py > A) return;
    dentro = false; soltarEm = Infinity; encostar(px, py);
  };
  const aoSoltar = (e: PointerEvent) => { if (e.pointerType !== "mouse" && soltarEm) soltarEm = performance.now() + 420; };

  const pintarTinta = (dt: number) => {
    const deX = novo ? cx : x, deY = novo ? cy : y;
    const pinta = dentro && temClara;
    if (pinta) {
      const k = novo ? 1 : 1 - Math.exp(-dt * 17);
      x = deX + (cx - deX) * k; y = deY + (cy - deY) * k; novo = false;
      const dx = x - deX, dy = y - deY, d = Math.hypot(dx, dy);
      if (d > .6) {                                        // as cerdas viram aos poucos na direção do gesto
        const v = Math.min(1, d / (raio * .25));
        rx += (dx / d - rx) * v; ry += (dy / d - ry) * v;
        const n = Math.hypot(rx, ry) || 1; rx /= n; ry /= n;
      }
    }
    /* a textura guarda 256 níveis: o que não dá um nível inteiro fica para o próximo quadro */
    sobra += dt / SECA; const seca = Math.floor(sobra * 255) / 255; sobra -= seca;
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadroTinta);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tintas[1], 0);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tintas[0]);
    gl.viewport(0, 0, tl, ta); gl.useProgram(pincel.p);
    gl.uniform2f(pincel.u("uTela"), L, A); gl.uniform2f(pincel.u("uAlvo"), tl, ta); gl.uniform1i(pincel.u("uTinta"), 3);
    gl.uniform2f(pincel.u("uDe"), deX, deY); gl.uniform2f(pincel.u("uAte"), x, y); gl.uniform2f(pincel.u("uRumo"), rx, ry);
    gl.uniform1f(pincel.u("uRaio"), raio); gl.uniform1f(pincel.u("uSeca"), seca); gl.uniform1f(pincel.u("uPinta"), pinta ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    tintas.reverse();
  };
  const pintarCena = () => {
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tintas[0]);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(cena.p);
    gl.uniform2f(cena.u("uTela"), L, A); gl.uniform2f(cena.u("uAlvo"), canvas.width, canvas.height);
    gl.uniform4f(cena.u("uFoto"), f.x, f.y, f.w, f.h); gl.uniform4f(cena.u("uTexto"), caixa[0], caixa[1], caixa[2], caixa[3]);
    gl.uniform1f(cena.u("uMenu"), menu);
    gl.uniform1i(cena.u("uImg"), 0); gl.uniform1i(cena.u("uMasc"), 1); gl.uniform1i(cena.u("uClara"), 2); gl.uniform1i(cena.u("uTinta"), 3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let id = 0, antes = 0, naTela = true, avisou = false;
  const quadro = (agora: number) => {
    id = 0;
    const dt = Math.min(.05, antes ? (agora - antes) / 1000 : .016);
    antes = agora;
    medir();
    if (soltarEm && agora > soltarEm) aoSair();
    pintarTinta(dt); pintarCena();
    if (!avisou) { avisou = true; pronta(); pedirClara(); }
    if (soltarEm || performance.now() - gesto < DESCANSO) seguir(); else antes = 0;
  };
  const seguir = () => { if (!id && naTela && !document.hidden) id = requestAnimationFrame(quadro); };
  const parar = () => { cancelAnimationFrame(id); id = 0; antes = 0; };
  const parada = () => { medir(); pintarCena(); pronta(); };   // menos movimento: uma imagem só

  const io = new IntersectionObserver(([e]) => { naTela = e.isIntersecting; if (naTela) seguir(); else parar(); });
  const ro = new ResizeObserver(() => { if (parado) parada(); else seguir(); });
  const aoEsconder = () => { if (document.hidden) parar(); else seguir(); };
  const aoPerder = (e: Event) => { e.preventDefault(); parar(); naTela = false; io.disconnect(); canvas.style.visibility = "hidden"; };   // a foto do CSS assume
  canvas.addEventListener("webglcontextlost", aoPerder);
  ro.observe(canvas);
  if (!parado) {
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
    morto = true; parar(); io.disconnect(); ro.disconnect();
    canvas.removeEventListener("webglcontextlost", aoPerder);
    document.removeEventListener("visibilitychange", aoEsconder);
    removeEventListener("pointermove", aoMover); removeEventListener("pointerdown", aoTocar);
    removeEventListener("pointerup", aoSoltar); removeEventListener("pointercancel", aoSoltar);
    document.documentElement.removeEventListener("pointerleave", aoSair);
    [...texturas, ...tintas].forEach((t) => gl.deleteTexture(t));
    gl.deleteFramebuffer(quadroTinta); gl.deleteVertexArray(vazio);
    gl.deleteProgram(cena.p); gl.deleteProgram(pincel.p);
  };
}
