/* O palco do mascote (personagem.html): mostra o corpo inteiro ou uma parte (cabeça, tronco, pernas, pés), veste as peças e deixa
   girar com o dedo, o mouse ou as setas. Parado, não gasta bateria: só desenha quando algo muda. */
import { THREE, avisarApp, carregarMascote, criarCena, criarRender, criarSombra, pecasDoEndereco } from './mascote3d.js';

/* cada enquadramento: o meio e a altura visível, em partes da altura do mascote (0 é o chão, 1 é o topo da cabeça). `largo` é a
   largura que tem de caber, em partes da altura visível: os dois tênis lado a lado ocupam mais que o resto do corpo */
const FOCOS = {
  corpo: { meio: 0.5, alto: 1.1 },
  cabeca: { meio: 0.865, alto: 0.37 },
  tronco: { meio: 0.655, alto: 0.52 },
  pernas: { meio: 0.29, alto: 0.6 },
  pes: { meio: 0.085, alto: 0.27, largo: 0.86 },
};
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
  const m = await carregarMascote(p.get('corpo') ?? 'homem');
  cena.add(m.grupo, criarSombra());
  m.vestir(alvo.pecas);

  /* o que a câmera mostra agora e para onde ela vai: o meio, a altura visível e as folgas de cima e de baixo (px) */
  const destino = () => ({ meio: FOCOS[alvo.foco].meio * m.altura, alto: FOCOS[alvo.foco].alto * m.altura, largo: FOCOS[alvo.foco].largo ?? 0.62, topo: alvo.topo, base: alvo.base });
  let agora = destino(), de = agora, ate = agora, t0 = 0, giro = GIRO_INICIAL, giroDe = giro, volta = false, impulso = 0, pedido = 0;
  const DURA = 420;

  function enquadrar() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const util = Math.max(h * 0.2, h - agora.topo - agora.base);
    /* cabe na altura útil; numa tela estreita, também na largura (o corpo inteiro com os braços) */
    const largo = Math.min(m.largura * 1.12, agora.alto * agora.largo), alto = Math.max(agora.alto, (largo * util) / w);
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
    m.grupo.rotation.y = giro;
    enquadrar();
    render.render(cena, camera);
    if (mais) desenhar();
  }
  const desenhar = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
  const ajustar = () => { render.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false); desenhar(); };
  window.addEventListener('resize', ajustar);

  /* girar: arrastar para os lados (com um resto de impulso ao soltar) ou as setas do teclado */
  let x = null;
  tela.addEventListener('pointerdown', (e) => { x = e.clientX; impulso = 0; volta = false; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', (e) => { if (x === null) return; const d = (e.clientX - x) * 0.011; x = e.clientX; giro += d; impulso = parado ? 0 : d * 0.6; desenhar(); });
  for (const fim of ['pointerup', 'pointercancel']) tela.addEventListener(fim, () => { x = null; desenhar(); });
  tela.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (d) { giro += d; desenhar(); e.preventDefault(); } });

  function receber(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.pecas)) { alvo.pecas = msg.pecas; m.vestir(msg.pecas); }
    if (typeof msg.girar === 'number') { giro += msg.girar; }
    const antes = JSON.stringify(destino());
    if (msg.foco in FOCOS) {
      if (msg.foco !== alvo.foco) {   // muda de parte: volta a ficar de frente pelo caminho mais curto
        const v = Math.PI * 2; impulso = 0; volta = true; giroDe = giro - Math.round((giro - GIRO_INICIAL) / v) * v;
      }
      alvo.foco = msg.foco;
    }
    if (typeof msg.topo === 'number') alvo.topo = msg.topo;
    if (typeof msg.base === 'number') alvo.base = msg.base;
    if (JSON.stringify(destino()) !== antes) { de = { ...agora }; ate = destino(); t0 = performance.now(); }
    desenhar();
  }
  window.receberDoApp = receber;   // o celular chama por injectJavaScript
  window.addEventListener('message', (e) => { if (e.origin === location.origin) receber(e.data?.paraMascote3d); });

  ajustar();
  requestAnimationFrame(() => requestAnimationFrame(() => avisarApp({ tipo: 'pronto' })));
}
