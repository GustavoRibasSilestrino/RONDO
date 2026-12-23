/* O mascote em 3D: carrega o corpo e as roupas, veste e desveste as peças e cuida da luz. É usado por duas páginas, que o app
   abre num quadro: personagem.html (o provador e a criação do mascote) e foto.html (a câmera com o mascote).

   Os modelos são a cópia leve dos personagens aprovados pelo dono (RONDO 3D/montagem, fora do git): o parado, RONDO_MALE_V5, em
   2026-12-22, e o do bíceps, RONDO_MALE_POSE_BICEPS_V2, em 2026-12-23. As mesmas peças, com menos triângulos e o relevo guardado
   na textura. As pernas, o shorts e o tênis são iguais em todas as poses e ficam num arquivo só (homem-pecas.glb); cada pose é
   outro arquivo, só com o corpo (rosto, tronco e braços). O three.js vem do jsDelivr, liberado no CSP do app.

   PARA PÔR UMA ROUPA NOVA: exporte a peça dentro de homem-pecas.glb com um nome próprio e acrescente a linha dela em PECAS, com
   o mesmo id de src/lib/roupas.ts.
   PARA PÔR UMA POSE NOVA: salve o corpo na pose em modelos/personagem/, com os mesmos ossos dos braços e da cabeça, e acrescente a
   linha dela em POSES: ela aparece sozinha no seletor da câmera. Para ele chegar nela se mexendo, ponha-a também em emocao.js. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js/+esm';
import { DRACOLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/DRACOLoader.js/+esm';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js/+esm';

export { THREE };

const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/';

/* cada peça de roupa e os nomes dela dentro do GLB */
export const PECAS = {
  'shorts-verde': ['SHORTS'],
  'tenis-branco': ['SHOE_L', 'SHOE_R'],
};

/* o que não muda com a pose: o arquivo das pernas e das roupas, a altura (m) e o ajuste que põe os pés no chão e o corpo no meio */
const BASES = {
  homem: { arquivo: 'homem-pecas.glb', altura: 1.7349, lugar: [0.00097, -0.0001, 0.0096] },
};

/* as poses de cada corpo; a primeira é a de sempre. `lados`: quanto ele ocupa à esquerda e à direita do meio, visto de frente (m) */
export const POSES = {
  homem: [
    { id: 'parado', nome: 'Parado', arquivo: 'homem-parado.glb', lados: [0.3, 0.3] },
    { id: 'biceps', nome: 'Bíceps', arquivo: 'homem-biceps.glb', lados: [0.5, 0.31] },
  ],
};
const corpoCerto = (corpo) => (corpo in POSES ? corpo : 'homem');
const poseCerta = (corpo, pose) => POSES[corpo].find((p) => p.id === pose) ?? POSES[corpo][0];

/* fala com o app: no celular pela WebView, no navegador pelo quadro. Sempre um objeto com `tipo`. */
export function avisarApp(msg) {
  try { window.ReactNativeWebView?.postMessage(JSON.stringify(msg)); } catch { /* fora do app */ }
  try { if (window.parent !== window) window.parent.postMessage({ mascote3d: msg }, location.origin); } catch { /* sem quadro */ }
}

/* A cor do mascote na tela tem de ser a das fotos aprovadas pelo dono (Blender, AgX). Sozinho, o AgX do three.js deixa a pele
   pálida e o Neutral deixa alaranjada: a mistura dos dois, medida em 12 pontos do corpo contra a foto, chega na mesma cor. */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
  `vec3 CustomToneMapping( vec3 color ) {
    float luz = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) * toneMappingExposure;
    return mix( NeutralToneMapping( color ), AgXToneMapping( color ), clamp( 0.3 + 0.8 * ( 1.0 - smoothstep( 0.0, 0.2, luz ) ), 0.0, 1.0 ) );
  }`,
);

/* o desenhista: transparente (o fundo é do app ou o vídeo da câmera), com as cores fiéis às das texturas */
export function criarRender(tela, opcoes = {}) {
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance', ...opcoes });
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  render.outputColorSpace = THREE.SRGBColorSpace;
  render.toneMapping = THREE.CustomToneMapping;
  render.toneMappingExposure = 0.8;
  render.setClearColor(0x000000, 0);
  return render;
}

/* a cena com a luz de estúdio: uma principal da frente e de cima, uma que abre a sombra e um contorno atrás */
export function criarCena(render) {
  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(render);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.4;
  pmrem.dispose();
  const luz = (cor, forca, x, y, z) => { const l = new THREE.DirectionalLight(cor, forca); l.position.set(x, y, z); cena.add(l); return l; };
  luz(0xfff4e8, 1.68, -1.3, 1.6, 3);
  luz(0xe4ecff, 0.56, 1.8, 0.5, 2.6);
  luz(0xffffff, 1.2, 0.6, 2.2, -2.8);
  return cena;
}

/* a sombra de contato, macia, embaixo dos pés */
export function criarSombra(raio = 0.42, forca = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  d.addColorStop(0, `rgba(0,0,0,${forca})`); d.addColorStop(0.45, `rgba(0,0,0,${forca * 0.42})`); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.renderOrder = -1;
  return m;
}

let leitor = null;
function lerGlb(arquivo) {
  if (!leitor) {
    const draco = new DRACOLoader(); draco.setDecoderPath(DRACO);
    leitor = new GLTFLoader(); leitor.setDRACOLoader(draco);
  }
  return leitor.loadAsync(`modelos/personagem/${arquivo}`);
}

const texturasDe = (modelo) => { const l = new Set(); modelo.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v?.isTexture) l.add(v); }); return [...l]; };
function arrumar(modelo) {
  modelo.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 4; } });
  return modelo;
}

/* carrega só o corpo de uma pose. `ladoMax` diminui as texturas: no celular, dois corpos inteiros ao mesmo tempo pesam na memória */
export async function carregarCorpo(corpo = 'homem', pose = null, ladoMax = 0) {
  const qual = corpoCerto(corpo), p = poseCerta(qual, pose), modelo = arrumar((await lerGlb(p.arquivo)).scene);
  modelo.position.set(...BASES[qual].lugar);
  const texturas = texturasDe(modelo);
  for (const t of texturas) {
    const im = t.image;
    if (!ladoMax || im.width <= ladoMax) continue;
    const c = document.createElement('canvas'); c.width = ladoMax; c.height = Math.round((im.height * ladoMax) / im.width);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    im.close?.(); t.image = c; t.needsUpdate = true;
  }
  return {
    pose: p.id, lados: p.lados, modelo, texturas,
    soltar() { modelo.removeFromParent(); modelo.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); for (const t of texturas) { t.dispose(); t.image?.close?.(); } },
  };
}

/* carrega o mascote inteiro, já em pé no chão e no meio. Devolve o grupo, a altura, `vestir(ids)` e `trocarPose(id)` */
export async function carregarMascote(corpo = 'homem', pose = null) {
  const qual = corpoCerto(corpo), base = BASES[qual];
  const [pecas, primeiro] = await Promise.all([lerGlb(base.arquivo).then((g) => arrumar(g.scene)), carregarCorpo(qual, pose)]);
  const partes = {};
  pecas.traverse((o) => { if (o.name) partes[o.name] = o; });
  pecas.position.set(...base.lugar);
  const grupo = new THREE.Group(); grupo.add(pecas, primeiro.modelo);
  let vez = 0;
  return {
    grupo, partes, altura: base.altura, corpo: primeiro,
    vestir(ids) { for (const [id, nomes] of Object.entries(PECAS)) for (const n of nomes) if (partes[n]) partes[n].visible = ids.includes(id); },
    async trocarPose(id) {   // as roupas e a cor delas continuam: só o corpo muda
      const minha = ++vez;
      if (this.corpo.pose === id) return;
      const novo = await carregarCorpo(qual, id);
      if (minha !== vez) { novo.soltar(); return; }   // a pessoa já escolheu outra
      this.corpo.soltar(); this.corpo = novo; grupo.add(novo.modelo);
    },
  };
}

/* as peças que vieram no endereço (?pecas=a,b), só as que existem */
export const pecasDoEndereco = (texto) => (texto ?? '').split(',').filter((id) => id in PECAS);
