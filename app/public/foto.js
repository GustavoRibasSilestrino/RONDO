/* A câmera com o mascote (foto.html). O vídeo fica atrás e o mascote, em 3D e transparente, na frente. A pessoa arrasta o mascote
   para onde quiser, muda o tamanho com dois dedos (ou os botões, ou a rodinha) e gira pelo botão. Ao tirar a foto, o quadro do
   vídeo e o mascote são juntados numa imagem só, igual ao que estava na tela. */
import { POSES, THREE, avisarApp, carregarMascote, criarCena, criarRender, criarSombra, pecasDoEndereco } from './mascote3d.js';

const p = new URLSearchParams(location.search);
const corpo = p.get('corpo') in POSES ? p.get('corpo') : 'homem', pecas = pecasDoEndereco(p.get('pecas'));
let nome = 'o personal';   // o app manda o nome dado a ele por mensagem (não vai no endereço)
const el = (id) => document.getElementById(id);
const palco = el('palco'), video = el('video'), tela = el('tela'), dica = el('dica'), previa = el('previa');
const LADO_MAX = 1920;   // o lado maior da foto pronta, em px

let lado = 'user';        // começa na câmera da frente: a pessoa sai na foto junto com o mascote
let fluxo = null, imagem = null, foto = null, mascote = null, pose = POSES[corpo][0].id;
const estado = (e) => { palco.dataset.estado = e; };
const falar = (t) => { dica.textContent = t; };

/* ---------- a câmera ---------- */
function parar() { fluxo?.getTracks().forEach((t) => t.stop()); fluxo = null; video.srcObject = null; }
async function abrirCamera() {
  parar(); imagem = null; delete palco.dataset.parado; el('problema').hidden = true; previa.hidden = true; video.hidden = false;
  estado('abrindo'); falar('Abrindo a câmera…');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotFoundError' });
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: lado }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    video.srcObject = fluxo;
    const real = fluxo.getVideoTracks()[0].getSettings().facingMode;
    video.classList.toggle('espelho', (real ?? lado) !== 'environment');   // a da frente (e a do computador) aparece como espelho
    await video.play();
    pronta();
  } catch (e) { problema(e?.name); }
}
function problema(motivo) {
  parar(); estado('problema');
  const negada = motivo === 'NotAllowedError' || motivo === 'SecurityError';
  el('titulo').textContent = negada ? 'A câmera está bloqueada' : motivo === 'NotReadableError' ? 'A câmera está em uso' : 'Nenhuma câmera encontrada';
  el('explica').textContent = negada ? 'Libere a câmera para o RONDO nos ajustes do aparelho ou do navegador e tente de novo. Você também pode pôr o personal numa foto que já tem.'
    : motivo === 'NotReadableError' ? 'Outro aplicativo está usando a câmera. Feche ele e tente de novo, ou ponha o personal numa foto que já tem.'
      : 'Conecte uma câmera e tente de novo, ou ponha o personal numa foto que já tem.';
  el('ajustar').hidden = !(negada && window.ReactNativeWebView);
  el('problema').hidden = false;
}
const pronta = () => { if (!mascote) return; estado('camera'); falar(`Arraste ${nome} para o lugar certo.`); };

/* uma foto da galeria no lugar da câmera */
el('arquivo').addEventListener('change', async (e) => {
  const f = e.target.files?.[0]; e.target.value = '';
  if (!f) return;
  try {
    const im = new Image(); im.src = URL.createObjectURL(f); await im.decode();
    parar(); imagem = im; previa.src = im.src; previa.alt = 'A foto da galeria'; previa.hidden = false; video.hidden = true; el('problema').hidden = true; palco.dataset.parado = '1'; pronta();
  } catch { el('explica').textContent = 'Não foi possível abrir essa imagem. Escolha outra.'; }
});

/* ---------- o mascote por cima ---------- */
const render = criarRender(tela, { preserveDrawingBuffer: true }), cena = criarCena(render), camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
const DIST = 6, apoio = new THREE.Group(); cena.add(apoio); apoio.add(criarSombra(0.4, 0.42));
/* onde o mascote está: o meio dos pés em partes da tela (0 a 1), a altura dele em partes da altura da tela, e o giro */
const PE = Math.min(0.86, 1 - 176 / Math.max(1, window.innerHeight));   // os pés acima do seletor de pose e do botão da foto
const lugar = { x: 0.3, y: PE, alto: Math.min(0.56, PE - 0.12), giro: 0.24 };   // começa à esquerda e de leve virado para a pessoa
let pedido = 0;
const desenhar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(window.innerWidth, window.innerHeight); }); };
function pintar(w, h) {
  if (!mascote) return;
  const alturaMundo = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), escala = (lugar.alto * alturaMundo) / mascote.altura;
  camera.aspect = w / h; camera.position.set(0, 0, DIST); camera.updateProjectionMatrix();
  apoio.position.set((lugar.x - 0.5) * alturaMundo * camera.aspect, (0.5 - lugar.y) * alturaMundo, 0);
  apoio.scale.setScalar(escala); apoio.rotation.set(0.045, 0, 0); mascote.grupo.rotation.y = lugar.giro;
  render.render(cena, camera);
}
function ajustar() { render.setSize(window.innerWidth, window.innerHeight, false); desenhar(); }
window.addEventListener('resize', ajustar);
const prender = (v, a, b) => Math.min(b, Math.max(a, v));
function mover(dx, dy) { lugar.x = prender(lugar.x + dx, 0.02, 0.98); lugar.y = prender(lugar.y + dy, 0.25, 1.35); desenhar(); }
function aumentar(k) { const antes = lugar.alto; lugar.alto = prender(lugar.alto * k, 0.18, 1.7); lugar.y = prender(lugar.y + (lugar.alto - antes) * 0.35, 0.25, 1.35); desenhar(); }

/* um dedo move; dois dedos mudam o tamanho e giram */
const dedos = new Map(); let par = null;
const medir = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), g: Math.atan2(b.y - a.y, b.x - a.x) }; };
tela.addEventListener('pointerdown', (e) => { tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); par = dedos.size === 2 ? medir() : null; falar(''); });
tela.addEventListener('pointermove', (e) => {
  const a = dedos.get(e.pointerId); if (!a) return;
  const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY;
  if (dedos.size === 1) mover(dx / window.innerWidth, dy / window.innerHeight);
  else if (dedos.size === 2 && par) { const n = medir(); aumentar(n.d / Math.max(1, par.d)); let g = n.g - par.g; if (g > Math.PI) g -= Math.PI * 2; if (g < -Math.PI) g += Math.PI * 2; lugar.giro += g * 1.6; par = n; }
});
for (const fim of ['pointerup', 'pointercancel']) tela.addEventListener(fim, (e) => { dedos.delete(e.pointerId); par = dedos.size === 2 ? medir() : null; });
tela.addEventListener('wheel', (e) => { e.preventDefault(); aumentar(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
tela.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key]; if (d) { e.preventDefault(); mover(...d); } });
el('ajustes').addEventListener('click', (e) => {
  const faz = e.target.closest('button')?.dataset.faz;
  if (faz === 'maior') aumentar(1.12); if (faz === 'menor') aumentar(1 / 1.12); if (faz === 'girar') { lugar.giro += Math.PI / 6; desenhar(); }
  if (faz) falar('');
});

/* as poses: aparecem para escolher quando houver mais de uma (POSES, em mascote3d.js). Troca só o corpo: a roupa continua */
let primeiro = null;
async function porMascote() {
  if (!mascote) {
    const m = await (primeiro ??= carregarMascote(corpo, pose).catch((e) => { primeiro = null; throw e; }));
    if (!mascote) { mascote = m; m.vestir(pecas); apoio.add(m.grupo); }
  }
  await mascote.trocarPose(pose);
  caber(); ajustar();
}
/* um braço aberto não pode nascer cortado: se ele cabe na tela, anda para o lado até caber inteiro */
function caber() {
  const px = (lugar.alto * window.innerHeight) / mascote.altura / window.innerWidth, [e, d] = mascote.corpo.lados.map((l) => l * px + 0.02);
  if (e + d <= 1) lugar.x = prender(lugar.x, e, 1 - d);
}
if (POSES[corpo].length > 1) {
  const caixa = el('poses'); caixa.hidden = false;
  for (const q of POSES[corpo]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = q.nome; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(q.id === pose));
    b.addEventListener('click', async () => {
      if (q.id === pose) return;
      pose = q.id; for (const x of caixa.children) x.setAttribute('aria-checked', String(x === b));
      falar('Trocando a pose…'); try { await porMascote(); if (pose === q.id) falar(''); } catch {
        if (pose !== q.id) return;   // já escolheu outra
        pose = mascote?.corpo.pose ?? POSES[corpo][0].id; for (const [i, x] of [...caixa.children].entries()) x.setAttribute('aria-checked', String(POSES[corpo][i].id === pose));
        falar('Não foi possível carregar essa pose. Tente de novo.');
      }
    });
    caixa.append(b);
  }
}

/* ---------- tirar a foto: o quadro do vídeo (do jeito que aparece na tela) com o mascote por cima ---------- */
el('tirar').addEventListener('click', () => {
  const fonte = imagem ?? video, fw = imagem ? imagem.naturalWidth : video.videoWidth, fh = imagem ? imagem.naturalHeight : video.videoHeight;
  if (!fw || !fh || !mascote) return;
  const w = window.innerWidth, h = window.innerHeight, k = Math.max(w / fw, h / fh), cw = w / k, ch = h / k;   // o pedaço do vídeo que está à vista
  const esc = Math.min(LADO_MAX / Math.max(cw, ch), Math.max(1, 1440 / Math.max(cw, ch))), W = Math.round(cw * esc), H = Math.round(ch * esc);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.save(); if (!imagem && video.classList.contains('espelho')) { g.translate(W, 0); g.scale(-1, 1); }
  g.drawImage(fonte, (fw - cw) / 2, (fh - ch) / 2, cw, ch, 0, 0, W, H); g.restore();
  const razao = render.getPixelRatio();
  render.setPixelRatio(1); render.setSize(W, H, false); pintar(W, H); g.drawImage(tela, 0, 0, W, H);
  render.setPixelRatio(razao); ajustar();
  foto = { uri: c.toDataURL('image/jpeg', 0.88), largura: W, altura: H };
  previa.src = foto.uri; previa.alt = 'A foto que você tirou'; previa.hidden = false; estado('previa'); falar(''); el('usar').focus({ preventScroll: true });
});
el('outra').addEventListener('click', () => { foto = null; if (imagem) { previa.src = imagem.src; pronta(); } else { previa.hidden = true; pronta(); } el('tirar').focus({ preventScroll: true }); });
el('usar').addEventListener('click', () => { if (foto) { avisarApp({ tipo: 'foto', ...foto }); parar(); } });
el('virar').addEventListener('click', () => { lado = lado === 'user' ? 'environment' : 'user'; void abrirCamera(); });
el('tentar').addEventListener('click', () => { void (mascote ? abrirCamera() : iniciar()); });
el('ajustar').addEventListener('click', () => avisarApp({ tipo: 'ajustes' }));   // no celular: abre os ajustes do aparelho
const fechar = () => { parar(); avisarApp({ tipo: 'fechar' }); };
el('fechar').addEventListener('click', fechar);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
window.addEventListener('pagehide', parar);
/* o celular desliga a câmera quando o app vai para trás: ao voltar, abre de novo */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && palco.dataset.estado === 'camera' && !imagem && fluxo?.getVideoTracks()[0]?.readyState === 'ended') void abrirCamera(); });

/* o nome do mascote, mandado pelo app */
function receber(msg) { if (msg && typeof msg.nome === 'string' && msg.nome) { nome = msg.nome.slice(0, 24); if (palco.dataset.estado === 'camera' && dica.textContent) pronta(); } }
window.receberDoApp = receber;
window.addEventListener('message', (e) => { if (e.origin === location.origin) receber(e.data?.paraMascote3d); });
avisarApp({ tipo: 'pronto' });

async function iniciar() {
  const camera3d = abrirCamera();
  try { await porMascote(); } catch {
    await camera3d; parar(); estado('problema'); el('titulo').textContent = 'O personal não carregou'; el('explica').textContent = 'Confira a internet e tente de novo.'; el('problema').hidden = false; return;
  }
  await camera3d;
  if (palco.dataset.estado === 'abrindo') pronta();
}
void iniciar();
