import dadosUrl from "../assets/cenas/hero-cabeca.bin?url";
import corUrl from "../assets/cenas/hero-cabeca-cor.webp";
import relevoUrl from "../assets/cenas/hero-cabeca-relevo.webp";
import partesUrl from "../assets/cenas/hero-cabeca-partes.webp";

/* A cabeça 3D da primeira tela (arquivo do dono, "rosto tela inicial.glb"; aqui vai uma cópia leve). Ela é desenhada uma vez
   para cada tela, com a mesma malha e a mesma posição: a escura (fundo preto, fio de luz verde) e a clara (fundo branco,
   contraluz). A luz não é inventada: foi medida nas duas fotos da primeira tela (hero-oculos e hero-oculos-claro) e fica fixa no
   lugar; quem gira é a cabeça, então o brilho corre pelo rosto como numa pessoa de verdade. São duas partes:
   1. a luz ampla, com a sombra que a cabeça faz nela mesma: 16 números por ponto da malha (harmônicos esféricos);
   2. os fios de luz e os brilhos: um mapa pela direção da superfície, um por material (pele, cabelo e lente).
   O pescoço gira aos poucos, do peito para o queixo, e a base some por cima dos ombros da foto.
   As medidas estão em pontos da foto (1536 x 1024), para a cabeça cair sempre no mesmo lugar dela. */

const ESCALA = 860, LONGE = 6, ALTO = .62, DESCE = 334.53, MEIO = 768;   // a câmera do encaixe com a foto
export const CAIXA = { x: 330, y: -70, w: 876, h: 830 };                 // o pedaço da foto que a cabeça ocupa, com folga para girar

type Cabecalho = {
  pontos: number; triangulos: number; min: number[]; passo: number; luz: number[]; uv: number[][][];
  bases: number[][]; sigma: number; pares: number[]; pele: number[]; cabelo: number[];
};
export type Dados = { c: Cabecalho; pesos: Float32Array; indices: Uint16Array; lugares: Uint16Array; luzes: Int8Array; imagens: HTMLImageElement[] };

const TIPOS = 6;   // pele escura, pele clara, cabelo escuro, cabelo claro, lente escura, lente clara

const VERTICE = `#version 300 es
precision highp float;
layout(location=0) in vec4 aLugar;                     // x, y, z e de qual vista vem a textura
layout(location=1) in vec4 aL0; layout(location=2) in vec4 aL1; layout(location=3) in vec4 aL2; layout(location=4) in vec4 aL3;
uniform vec3 uMin; uniform float uPasso, uClaridade;
uniform vec4 uEixoU[5], uEixoV[5], uCaixa;
uniform vec4 uParada[72], uGirada[72];                 // a luz vista pelo corpo parado e pela cabeça girada
uniform vec2 uGiro;                                    // para o lado e para baixo
out vec3 vCor[6]; out vec2 vUv; out vec3 vResto;       // vResto: quanto gira, claridade, quanto cobre a foto
out vec3 vRosto;                                      // x e y da cabeça parada, e a distância do eixo depois de girar
#define SOMA(l, i) (dot(aL0, l[i]) + dot(aL1, l[i + 1]) + dot(aL2, l[i + 2]) + dot(aL3, l[i + 3]))
#define LUZ(l, i) vec3(SOMA(l, i), SOMA(l, i + 4), SOMA(l, i + 8))
void main() {
  vec3 p = uMin + aLugar.xyz * uPasso;
  float lado = abs(p.x);
  float g = smoothstep(.15, .43, p.y + .35 * p.z) * (1. - smoothstep(.15, .26, lado) * (1. - smoothstep(.36, .42, p.y)));
  float parado = ${DESCE.toFixed(2)} + (${ALTO} - p.y) * ${ESCALA}. / (1. - p.z / ${LONGE}.);
  vResto = vec3(g, aL0.x * uClaridade, 1. - smoothstep(655., 742., parado + 105. * smoothstep(.12, .30, lado)));
  vec4 h = vec4(p, 1.); vec2 parada = p.xy; int v = int(aLugar.w + .5);
  vUv = vec2(dot(h, uEixoU[v]), dot(h, uEixoV[v]));
  for (int t = 0; t < 6; t++) vCor[t] = mix(LUZ(uParada, t * 12), LUZ(uGirada, t * 12), g);

  vec2 a = uGiro * g, s = sin(a), c = cos(a);
  const vec3 nuca = vec3(0., .30, -.08);
  p -= nuca; p = vec3(p.x, c.y * p.y - s.y * p.z, s.y * p.y + c.y * p.z);
  p = vec3(c.x * p.x + s.x * p.z, p.y, c.x * p.z - s.x * p.x) + nuca;
  vRosto = vec3(parada, p.x);
  float w = 1. - p.z / ${LONGE}.;
  vec2 q = vec2(${MEIO}. * w + p.x * ${ESCALA}., ${DESCE.toFixed(2)} * w + (${ALTO} - p.y) * ${ESCALA}.);   // em pontos da foto, vezes w
  vec2 n = (q - uCaixa.xy * w) / uCaixa.zw * 2. - w;
  gl_Position = vec4(n.x, -n.y, -p.z * .9 * w, w);
}`;

const COR = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 vCor[6]; in vec2 vUv; in vec3 vResto; in vec3 vRosto;
uniform sampler2D uCor, uRelevo, uPartes; uniform sampler2DArray uMapa;
uniform vec3 uPele, uCabelo; uniform vec2 uGiro; uniform float uLente;
layout(location=0) out vec4 escura; layout(location=1) out vec4 clara;
float acaso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 tex = texture(uCor, vUv).rgb, parte = texture(uPartes, vUv).rgb;
  vec3 n = normalize(texture(uRelevo, vUv).xyz * 2. - 1.);
  /* a curva da lente, medida na malha do dono: lisa de ponta a ponta, sem os degraus que uma textura deixaria no reflexo */
  vec2 l = vec2(vRosto.x * 5., (vRosto.y - .66) * 10.); float l2 = l.x * l.x;
  vec3 lente = normalize(vec3(l.x * (.7987 + l2 * (.9061 + .4553 * l2) + l.y * (-.1092 + .2690 * l2 + .1460 * l.y)),
    -.04 + l.y * (.3744 + .0614 * l2 + .0171 * l.y) + l2 * (-.1025 + .1160 * l2), 1.));
  n = normalize(mix(n, lente, parte.r));
  vec2 a = uGiro * vResto.x, s = sin(a), c = cos(a);
  n = vec3(n.x, c.y * n.y - s.y * n.z, s.y * n.y + c.y * n.z);
  n = vec3(c.x * n.x + s.x * n.z, n.y, c.x * n.z - s.x * n.x);

  /* a direção da superfície vira um ponto num disco: no meio o que olha para a câmera, na borda o que olha para o lado */
  float r = min(acos(clamp(n.z, -1., 1.)) / 1.5707963, 1.), m = length(n.xy) + 1e-5;
  vec2 d = vec2(abs(n.x), n.y) / m * r; d.y = d.y * .5 + .5;
  float sombra = clamp(vResto.y * 1.25, 0., 1.);
  sombra *= 1. - .8 * (1. - smoothstep(.0, .05, abs(vRosto.y - .765))) * step(.5, n.y + .75);       // a testa logo acima da armação
  #define LUZ(t) clamp(vCor[t] + texture(uMapa, vec3(d, float(t))).rgb * sombra, 0., 1.)

  vec3 ap = clamp(tex / uPele, .4, 1.8), ac = clamp(tex / uCabelo, .4, 1.8);
  vec3 e = LUZ(0) * sqrt(dot(ap, vec3(.3333))), k = LUZ(1) * pow(ap, vec3(.7));
  vec3 ce = LUZ(2), ck = LUZ(3);

  /* na tela escura, o que a medida das fotos amacia demais: o miolo do rosto quase preto, o fio de luz no contorno (verde do
     queixo para baixo, branco nas orelhas) e a luz na ponta dos cachos */
  float rosto = smoothstep(.36, .41, vRosto.y);           // no rosto só a beirada de fora; no pescoço o fio é mais largo
  float fio = smoothstep(mix(.69, .80, rosto), mix(.93, .99, rosto), r) * mix(1., mix(.3, 1., smoothstep(.07, .12, abs(vRosto.x))), rosto) * smoothstep(.35, .8, abs(n.x) + max(n.y, 0.) * .6) * smoothstep(.1, .45, vResto.y);
  e = mix(vec3(dot(e, vec3(.3333))), e, .3) * mix(.4, .92, smoothstep(.03, .30, e.g));
  e = mix(e, mix(vec3(.60, .77, .62), vec3(.42, .44, .42), smoothstep(.46, .56, vRosto.y)), fio * .9);
  vec3 nc = normalize(vec3(n.xy * 1.6, n.z));
  float beira = smoothstep(.07, .21, abs(vRosto.z)), cacho = pow(clamp(dot(vec3(abs(nc.x), nc.yz), vec3(.86, .46, .20)), 0., 1.), 8.);
  ce = (ce * (.5 + .35 * beira) + vec3(.40, .41, .40) * cacho * beira * sombra) * pow(dot(ac, vec3(.3333)), 1.3);
  e = mix(e, ce * sqrt(dot(ac, vec3(.3333))), parte.g); k = mix(k, ck * pow(ac, vec3(.7)), parte.g);
  float metal = pow(clamp(abs(n.x) * .95 + n.z * .25, 0., 1.), 10.) * smoothstep(.13, .20, abs(vRosto.z)) * (1. - smoothstep(.25, .6, abs(n.y)));
  e = mix(e, vec3(.012) + metal * vec3(.24, .26, .25), parte.b); k = mix(k, ck * .4 + metal * vec3(.30, .32, .32), parte.b);
  d = vec2(min(d.x, uLente), clamp(d.y, .40, .56));      // a lente só foi medida até aqui; além disso repete a ponta
  vec3 le = LUZ(4) * 1.35, lk = LUZ(5) * 1.2;
  float reflexo = exp(-pow((r - .61) / .022, 2.)) * smoothstep(.45, .8, abs(n.x)) * smoothstep(.012, .04, vRosto.y - .60) * smoothstep(.012, .03, .712 - vRosto.y);
  e = mix(e, min(le, vec3(le.g)) + reflexo * vec3(.10, .42, .13), parte.r); k = mix(k, min(lk, vec3(lk.g)) + reflexo * vec3(.12, .38, .16), parte.r);

  /* o traço verde aceso no alto da lente */
  vec2 q = abs(vRosto.xy - vec2(0., .7015)) - vec2(.0215, .0012);
  float borda = length(max(q, 0.)) - .0016, traco = (1. - smoothstep(-.0004, .0008, borda)) * step(.5, parte.r + parte.b);
  e = mix(e, vec3(.10, .80, .16), traco); k = mix(k, vec3(.10, .68, .15), traco);

  float grao = (acaso(gl_FragCoord.xy) - .5) / 255.;
  escura = vec4((e + grao) * vResto.z, vResto.z); clara = vec4((k + grao) * vResto.z, vResto.z);
}`;

const imagem = (url: string) => new Promise<HTMLImageElement>((ok, erro) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = erro; i.src = url;
});

/* baixa e abre o arquivo da cabeça. Os números vêm como diferenças entre pontos vizinhos, que ocupam pouco comprimidas */
export async function buscarCabeca(): Promise<Dados> {
  const [resposta, ...imagens] = await Promise.all([fetch(dadosUrl), imagem(corUrl), imagem(relevoUrl), imagem(partesUrl)]);
  if (!resposta.ok || !resposta.body) throw new Error("cabeça");
  const b = await new Response(resposta.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const tam = new DataView(b).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, tam))) as Cabecalho;
  const nPesos = TIPOS * (c.pares.length + c.bases.length) * 3, pesos = new Float32Array(b, 4 + tam, nPesos);
  let onde = 4 + tam + nPesos * 4;
  const bytes = (n: number) => { const x = new Uint8Array(b, onde, n); onde += n; return x; };
  const ni = c.triangulos * 3, n = c.pontos;
  const indices = new Uint16Array(ni), baixo = bytes(ni), alto = bytes(ni);
  for (let i = 0, novo = 0; i < ni; i++) { const v = baixo[i] | (alto[i] << 8); indices[i] = novo - v; if (!v) novo++; }
  const desfaz = (v: number) => (v >>> 1) ^ -(v & 1);
  const lugares = new Uint16Array(n * 4), luzes = new Int8Array(n * 16);
  for (let e = 0; e < 3; e++) { const l = bytes(n), h = bytes(n); for (let i = 0, s = 0; i < n; i++) lugares[i * 4 + e] = s += desfaz(l[i] | (h[i] << 8)); }
  const vista = bytes(n); for (let i = 0; i < n; i++) lugares[i * 4 + 3] = vista[i];
  for (let e = 0; e < 16; e++) { const l = bytes(n); for (let i = 0, s = 0; i < n; i++) luzes[i * 16 + e] = s += desfaz(l[i]); }
  return { c, pesos, indices, lugares, luzes, imagens };
}

/* os 16 harmônicos esféricos de uma direção */
function harmonicos(x: number, y: number, z: number) {
  return [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y),
    .590044 * y * (3 * x * x - y * y), 2.890611 * x * y * z, .457046 * y * (5 * z * z - 1), .373176 * z * (5 * z * z - 3), .457046 * x * (5 * z * z - 1), 1.445306 * z * (x * x - y * y), .590044 * x * (x * x - 3 * y * y)];
}

type Programa = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
export type Cabeca = { tamanho: (l: number, a: number) => void; desenhar: (lado: number, baixo: number) => void; escura: WebGLTexture; clara: WebGLTexture; apagar: () => void };

/* prepara a cabeça. Usa as unidades de textura 4 a 7 e devolve as duas imagens prontas (cor já multiplicada pela cobertura) */
export function montarCabeca(gl: WebGL2RenderingContext, dados: Dados, programa: (vertice: string, cor: string) => Programa): Cabeca {
  const { c, pesos } = dados, prog = programa(VERTICE, COR), nPar = c.pares.length, porTipo = nPar + c.bases.length;
  const lixo: (() => void)[] = [() => gl.deleteProgram(prog.p)];

  const malha = gl.createVertexArray()!;
  gl.bindVertexArray(malha);
  const guardar = (alvo: number, x: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(alvo, b); gl.bufferData(alvo, x, gl.STATIC_DRAW); lixo.push(() => gl.deleteBuffer(b)); };
  guardar(gl.ARRAY_BUFFER, dados.lugares); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, 8, 0);
  guardar(gl.ARRAY_BUFFER, dados.luzes); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.BYTE, false, 16, i * 4); }
  guardar(gl.ELEMENT_ARRAY_BUFFER, dados.indices);
  gl.bindVertexArray(null);
  lixo.push(() => gl.deleteVertexArray(malha));

  const suave = (alvo: number, menor: number) => {
    gl.texParameteri(alvo, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(alvo, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(alvo, gl.TEXTURE_MIN_FILTER, menor); gl.texParameteri(alvo, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  const nova = () => { const t = gl.createTexture()!; lixo.push(() => gl.deleteTexture(t)); return t; };
  const pele = dados.imagens.map((i) => {
    const t = nova(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); suave(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  });

  /* o mapa dos brilhos: somas de manchas suaves, montadas aqui numa textura pequena por material */
  const ML = 48, MA = 96, pontos = new Float32Array(ML * MA * TIPOS * 4), manchas = new Float32Array(c.bases.length), k = 1 / (2 * c.sigma * c.sigma);
  for (let j = 0; j < MA; j++) for (let i = 0; i < ML; i++) {
    const u = (i + .5) / ML, v = (j + .5) / MA * 2 - 1;
    let soma = 1e-9;
    c.bases.forEach(([a, b], q) => { soma += manchas[q] = Math.exp(-((u - a) ** 2 + (v - b) ** 2) * k); });
    for (let t = 0; t < TIPOS; t++) for (let e = 0; e < 3; e++) {
      let s = 0;
      for (let q = 0; q < manchas.length; q++) s += manchas[q] * pesos[(t * porTipo + nPar + q) * 3 + e];
      pontos[((t * MA + j) * ML + i) * 4 + e] = s / soma;
    }
  }
  const mapa = nova();
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, mapa);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, ML, MA, TIPOS, 0, gl.RGBA, gl.FLOAT, pontos); suave(gl.TEXTURE_2D_ARRAY, gl.LINEAR);

  /* a luz ampla: 16 números por material e por cor. Para a cabeça girada, a luz gira ao contrário */
  const N = 400, direcoes = Array.from({ length: N }, (_, i) => {
    const z = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - z * z), f = Math.PI * (1 + Math.sqrt(5)) * (i + .5);
    return [r * Math.cos(f), r * Math.sin(f), z];
  }), base = direcoes.map(([x, y, z]) => harmonicos(x, y, z));
  const luzDe = (lado: number, baixo: number) => {
    const sl = Math.sin(lado), cl = Math.cos(lado), sb = Math.sin(baixo), cb = Math.cos(baixo), giro = new Float64Array(256);
    for (let i = 0; i < N; i++) {
      const [x, y0, z0] = direcoes[i], y = cb * y0 - sb * z0, z = sb * y0 + cb * z0, h = harmonicos(cl * x + sl * z, y, cl * z - sl * x), b = base[i];
      for (let a = 0; a < 16; a++) for (let e = 0; e < 16; e++) giro[a * 16 + e] += b[a] * h[e];
    }
    const fora = new Float32Array(TIPOS * 48), f = 4 * Math.PI / N;
    for (let t = 0; t < TIPOS; t++) for (let e = 0; e < 3; e++) for (let a = 0; a < 16; a++) {
      let s = 0;
      for (let q = 0; q < nPar; q++) s += giro[a * 16 + c.pares[q]] * pesos[(t * porTipo + q) * 3 + e];
      fora[t * 48 + e * 16 + a] = s * f * c.luz[a];
    }
    return fora;
  };

  const escura = nova(), clara = nova(), liso = gl.createFramebuffer()!, serrilha = gl.createFramebuffer()!;
  const caixas = [gl.createRenderbuffer()!, gl.createRenderbuffer()!, gl.createRenderbuffer()!];
  lixo.push(() => { gl.deleteFramebuffer(liso); gl.deleteFramebuffer(serrilha); caixas.forEach((b) => gl.deleteRenderbuffer(b)); });
  let L = 0, A = 0;
  const CORES = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];

  gl.useProgram(prog.p);
  gl.uniform3fv(prog.u("uMin"), c.min); gl.uniform1f(prog.u("uPasso"), c.passo); gl.uniform1f(prog.u("uClaridade"), c.luz[0] / .282095);
  gl.uniform4fv(prog.u("uEixoU"), c.uv.flatMap((v) => v[0])); gl.uniform4fv(prog.u("uEixoV"), c.uv.flatMap((v) => v[1]));
  gl.uniform4f(prog.u("uCaixa"), CAIXA.x, CAIXA.y, CAIXA.w, CAIXA.h);
  gl.uniform4fv(prog.u("uParada"), luzDe(0, 0));
  gl.uniform3fv(prog.u("uPele"), c.pele); gl.uniform3fv(prog.u("uCabelo"), c.cabelo); gl.uniform1f(prog.u("uLente"), .62);
  gl.uniform1i(prog.u("uCor"), 4); gl.uniform1i(prog.u("uRelevo"), 5); gl.uniform1i(prog.u("uPartes"), 6); gl.uniform1i(prog.u("uMapa"), 7);

  return {
    escura, clara,
    tamanho(l, a) {
      if (l === L && a === A) return;
      L = l; A = a;
      const amostras = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindFramebuffer(gl.FRAMEBUFFER, liso); gl.activeTexture(gl.TEXTURE4);
      [escura, clara].forEach((t, i) => {
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, L, A, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); suave(gl.TEXTURE_2D, gl.LINEAR);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, CORES[i], gl.TEXTURE_2D, t, 0);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, serrilha);
      caixas.forEach((b, i) => {
        gl.bindRenderbuffer(gl.RENDERBUFFER, b);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, amostras, i < 2 ? gl.RGBA8 : gl.DEPTH_COMPONENT24, L, A);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i < 2 ? CORES[i] : gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b);
      });
      gl.drawBuffers(CORES);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("cabeça: quadro");
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    desenhar(lado, baixo) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, serrilha); gl.viewport(0, 0, L, A);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.useProgram(prog.p);
      gl.uniform2f(prog.u("uGiro"), lado, baixo); gl.uniform4fv(prog.u("uGirada"), luzDe(lado, baixo));
      pele.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.bindVertexArray(malha); gl.drawElements(gl.TRIANGLES, dados.indices.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      /* junta as amostras de cada ponto (sem serrilhado) nas duas imagens */
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, serrilha); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, liso);
      for (const i of [0, 1]) {
        gl.readBuffer(CORES[i]); gl.drawBuffers(i ? [gl.NONE, CORES[1]] : [CORES[0], gl.NONE]);
        gl.blitFramebuffer(0, 0, L, A, 0, 0, L, A, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    apagar: () => lixo.forEach((f) => f()),
  };
}
