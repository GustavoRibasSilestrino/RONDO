/* O mascote em 3D: carrega o corpo e as roupas, veste e desveste as peças e cuida da luz. É usado por duas páginas, que o app
   abre num quadro: personagem.html (o provador e a criação do mascote) e foto.html (a câmera com o mascote).

   O modelo é a cópia leve do personagem aprovado pelo dono em 2026-12-22 (RONDO 3D/montagem/RONDO_MALE_V5, fora do git): as
   mesmas peças, com menos triângulos e o relevo guardado na textura. O three.js vem do jsDelivr, liberado no CSP do app.

   PARA PÔR UMA ROUPA NOVA: exporte a peça dentro do GLB com um nome próprio e acrescente a linha dela em PECAS, com o mesmo id
   de src/lib/roupas.ts.
   PARA PÔR UMA POSE NOVA: salve o GLB do mascote na pose em modelos/personagem/ (com os mesmos nomes de peças) e acrescente a
   linha dela em POSES. O seletor de poses da câmera aparece sozinho quando houver mais de uma. */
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

/* as poses de cada corpo; a primeira é a de sempre */
export const POSES = {
  homem: [{ id: 'parado', nome: 'Parado', arquivo: 'homem.glb' }],
};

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

/* carrega o mascote (uma pose) já em pé no chão e no meio. Devolve o grupo, a altura e `vestir(ids)` */
export async function carregarMascote(corpo = 'homem', pose = null) {
  const lista = POSES[corpo] ?? POSES.homem;
  const qual = lista.find((p) => p.id === pose) ?? lista[0];
  const modelo = (await lerGlb(qual.arquivo)).scene;
  const partes = {};
  modelo.traverse((o) => {
    if (o.name) partes[o.name] = o;
    if (o.isMesh) { o.frustumCulled = false; for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 4; }
  });
  const caixa = new THREE.Box3().setFromObject(modelo), centro = caixa.getCenter(new THREE.Vector3());
  modelo.position.set(-centro.x, -caixa.min.y, -centro.z);
  const grupo = new THREE.Group(); grupo.add(modelo);
  return {
    grupo, partes, altura: caixa.max.y - caixa.min.y, largura: caixa.max.x - caixa.min.x,
    vestir(ids) { for (const [id, nomes] of Object.entries(PECAS)) for (const n of nomes) if (partes[n]) partes[n].visible = ids.includes(id); },
  };
}

/* as peças que vieram no endereço (?pecas=a,b), só as que existem */
export const pecasDoEndereco = (texto) => (texto ?? '').split(',').filter((id) => id in PECAS);
