/* O palco do mascote (personagem.html): mostra o corpo inteiro ou uma parte (cabeça, tronco, pernas, pés), veste as peças e deixa
   girar com o dedo, o mouse ou as setas. Tocado, ele faz a pose do bíceps e volta (emocao.js). Parado, não gasta bateria: só
   desenha quando algo muda. Com ?pose=biceps ele abre já na pose e fica nela (é assim na tela do mascote, no site). */
import { POSES, THREE, avisarApp, carregarCorpo, carregarMascote, criarCena, criarRender, criarSombra, pecasDoEndereco } from './mascote3d.js';
import { DURA_EMOCAO, criarGesto, instante } from './emocao.js';

/* cada enquadramento: o meio e a altura visível, em partes da altura do mascote (0 é o chão, 1 é o topo da cabeça). `largo` é a
   largura que tem de caber, em partes da altura visível: os dois tênis lado a lado ocupam mais que o resto do corpo */
const FOCOS = {
  corpo: { meio: 0.5, alto: 1.1 },
  cabeca: { meio: 0.865, alto: 0.37 },
  tronco: { meio: 0.655, alto: 0.52 },
  pernas: { meio: 0.29, alto: 0.6 },
  pes: { meio: 0.085, alto: 0.27, largo: 0.86 },
};
/* quem já descansa na pose (o site): o tronco abre para os dois braços e a cabeça sobe um pouco, por causa do punho */
const FOCOS_POSE = { ...FOCOS, cabeca: { meio: 0.86, alto: 0.4 }, tronco: { meio: 0.73, alto: 0.6, largo: 2 } };
/* durante a emoção a câmera abre, para o braço e o sorriso caberem; das pernas e dos pés ela vai para o corpo inteiro */
const FOCOS_EMOCAO = {
  corpo: { meio: 0.5, alto: 1.1 },
  cabeca: { meio: 0.83, alto: 0.46 },
  tronco: { meio: 0.72, alto: 0.68 },
  pernas: { meio: 0.5, alto: 1.36 },
  pes: { meio: 0.5, alto: 1.36 },
};
const GESTO = 'biceps';
const GIRO_INICIAL = -0.32;   // de leve para o lado: mostra o volume do rosto e do corpo
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

const p = new URLSearchParams(location.search);
const alvo = { foco: p.get('foco') in FOCOS ? p.get('foco') : 'corpo', pecas: pecasDoEndereco(p.get('pecas')), topo: Number(p.get('topo')) || 0, base: Number(p.get('base')) || 0 };

/* no meio de uma página que rola (a tela do mascote no site, ?rolagem=livre), a roda do mouse e o dedo continuam rolando a página */
if (p.get('rolagem') === 'livre') for (const el of [document.documentElement, document.body]) el.style.overscrollBehavior = 'auto';

iniciar().catch(() => avisarApp({ tipo: 'erro' }));

async function iniciar() {
  const tela = document.getElementById('tela');
  const render = criarRender(tela);
  const cena = criarCena(render);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 40);
  const m = await carregarMascote(p.get('corpo') ?? 'homem', p.get('pose'));
  cena.add(m.grupo, criarSombra());
  m.vestir(alvo.pecas);
  const naPose = m.corpo.pose === GESTO, ladosDoGesto = POSES.homem.find((x) => x.id === GESTO).lados;

  /* o que a câmera mostra agora e para onde ela vai: o meio, a altura visível, a largura que tem de caber (o corpo com os braços)
     e as folgas de cima e de baixo (px) */
  let emocao = 0;   // quando começou, ou 0 se ele está quieto
  const destino = () => {
    const f = (emocao ? FOCOS_EMOCAO : naPose ? FOCOS_POSE : FOCOS)[alvo.foco], lados = emocao ? ladosDoGesto : m.corpo.lados, corpo = 2 * Math.max(...lados);
    return { meio: f.meio * m.altura, alto: f.alto * m.altura, largo: emocao ? corpo * 1.04 : Math.min(corpo * (naPose ? 1.04 : 1.12), f.alto * m.altura * (f.largo ?? 0.62)), topo: alvo.topo, base: alvo.base };
  };
  let agora = destino(), de = agora, ate = agora, t0 = 0, giro = GIRO_INICIAL, giroDe = giro, volta = false, impulso = 0, pedido = 0;
  let escala = 1;   // quantos px tem um metro do mascote na tela
  const DURA = 420;

  function enquadrar() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const util = Math.max(h * 0.2, h - agora.topo - agora.base);
    const alto = Math.max(agora.alto, (agora.largo * util) / w);   // cabe na altura útil; numa tela estreita, também na largura
    escala = util / alto;
    const visivel = (alto * h) / util, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    camera.aspect = w / h;
    camera.position.set(0, agora.meio, visivel / 2 / tan);
    camera.setViewOffset(w, h, 0, (agora.base - agora.topo) / 2, w, h);
    camera.updateProjectionMatrix();
  }
  function quadro(t) {
    pedido = 0;
    let mais = false;
    if (ate !== agora) {
      const k = parado ? 1 : Math.min(1, Math.max(0, (t - t0) / DURA)), e = 1 - (1 - k) ** 4;
      if (volta) giro = giroDe + (GIRO_INICIAL - giroDe) * e;
      if (k >= 1) { agora = ate; volta = false; }
      else { agora = {}; for (const c in ate) agora[c] = de[c] + (ate[c] - de[c]) * e; mais = true; }
    }
    if (Math.abs(impulso) > 0.0004) { giro += impulso; impulso *= 0.93; mais = true; }
    if (emocao) { mexer(t - emocao); mais = true; }
    m.grupo.rotation.y = giro;
    enquadrar();
    render.render(cena, camera);
    if (mais) desenhar();
  }
  const desenhar = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
  const ajustar = () => { render.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false); desenhar(); };
  window.addEventListener('resize', ajustar);

  /* leva a câmera até o destino de agora; `deFrente` também desfaz o giro, pelo caminho mais curto */
  function irPara(deFrente) {
    if (deFrente) { const v = Math.PI * 2; impulso = 0; volta = true; giroDe = giro - Math.round((giro - GIRO_INICIAL) / v) * v; }
    de = { ...agora }; ate = destino(); t0 = performance.now(); desenhar();
  }

  /* a emoção: o corpo da pose só é baixado depois que o mascote já apareceu (com a economia de dados, só no primeiro toque) */
  let gesto = null, baixando = null;
  function mexer(t) {
    const fim = t >= DURA_EMOCAO, i = parado ? { k: naPose || !fim ? 1 : 0, pulo: 0, estica: 1, rosca: 0, cabeca: [0, 0, 0] } : instante(fim ? DURA_EMOCAO : t, naPose);
    gesto(i.k, i.rosca, i.cabeca);
    m.grupo.position.y = i.pulo; m.grupo.scale.set(1 / Math.sqrt(i.estica), i.estica, 1 / Math.sqrt(i.estica));
    if (fim) { emocao = 0; irPara(false); }
  }
  const prepararGesto = () => (baixando ??= (async () => {
    if (naPose) { gesto = criarGesto(null, m.corpo); return; }
    const c = await carregarCorpo(p.get('corpo') ?? 'homem', GESTO, matchMedia('(pointer: coarse)').matches ? 1024 : 0);
    const pronto = criarGesto(m.corpo, c);
    c.modelo.visible = false; m.grupo.add(c.modelo);
    for (const t of c.texturas) render.initTexture(t);   // já na placa de vídeo: a troca não trava
    gesto = pronto;
  })().catch(() => { baixando = null; }));   // sem internet: o próximo toque tenta de novo
  async function emocionar() {
    if (emocao) return;
    if (!gesto) await prepararGesto();
    if (!gesto || emocao) return;
    emocao = performance.now(); irPara(true);
  }

  /* girar: arrastar para os lados (com um resto de impulso ao soltar) ou as setas do teclado. Tocar sem arrastar (ou Enter): a emoção */
  let x = null, toque = null;
  const noMascote = (e) => Math.abs(e.clientX - window.innerWidth / 2) < 0.42 * escala;   // não vale tocar no vazio, longe dele
  tela.addEventListener('pointerdown', (e) => { x = e.clientX; toque = e.isPrimary && noMascote(e) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; impulso = 0; volta = false; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', (e) => {
    if (x === null) return;
    if (toque) { if (Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 8) return; toque = null; }   // tremer o dedo ainda é tocar
    const d = (e.clientX - x) * 0.011; x = e.clientX; giro += d; impulso = parado ? 0 : d * 0.6; desenhar();
  });
  tela.addEventListener('pointerup', () => { x = null; if (toque && performance.now() - toque.t < 500) void emocionar(); toque = null; desenhar(); });
  tela.addEventListener('pointercancel', () => { x = null; toque = null; desenhar(); });
  tela.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key];
    if (d) { giro += d; desenhar(); } else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) void emocionar(); } else return;
    e.preventDefault();
  });

  function receber(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.pecas)) { alvo.pecas = msg.pecas; m.vestir(msg.pecas); }
    if (typeof msg.girar === 'number') { giro += msg.girar; }
    const antes = JSON.stringify(destino());
    const mudou = msg.foco in FOCOS && msg.foco !== alvo.foco;   // muda de parte: volta a ficar de frente
    if (mudou) alvo.foco = msg.foco;
    if (typeof msg.topo === 'number') alvo.topo = msg.topo;
    if (typeof msg.base === 'number') alvo.base = msg.base;
    if (JSON.stringify(destino()) !== antes) irPara(mudou);
    desenhar();
  }
  window.receberDoApp = receber;   // o celular chama por injectJavaScript
  window.addEventListener('message', (e) => { if (e.origin === location.origin) receber(e.data?.paraMascote3d); });

  ajustar();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    avisarApp({ tipo: 'pronto' });
    if (naPose || !navigator.connection?.saveData) setTimeout(prepararGesto, naPose ? 0 : 900);
  }));
}
