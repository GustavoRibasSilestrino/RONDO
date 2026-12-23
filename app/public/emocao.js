/* A emoção do mascote: tocado, ele dá um pulinho, faz a pose do bíceps sorrindo, mostra o músculo e volta a ficar parado.

   São dois corpos aprovados pelo dono: o parado e o da pose, com o rosto sorrindo e outros braços. Os dois têm os mesmos ossos,
   então os braços do parado sobem até o meio do caminho, o corpo troca nessa hora (é o ponto mais rápido) e os da pose terminam o
   movimento. Parado ou na pose, os ossos ficam no descanso: aparece exatamente o modelo aprovado. */
import { THREE } from './mascote3d.js';

const V = (a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion();
/* D é o braço direito dele. Cada trecho vai de uma junta à outra */
const TRECHOS = [['OMBRO', 'COTOVELO'], ['COTOVELO', 'PULSO'], ['PULSO', 'MAO']];
/* para onde cada trecho está virado, além da direção dele: a dobra do cotovelo no braço, o polegar no antebraço e na mão */
const VIRADO = {
  parado: { D: [[0.3, 0, 1], [0.1, 0, 1], [0.1, 0, 1]], E: [[-0.3, 0, 1], [-0.1, 0, 1], [-0.1, 0, 1]] },
  biceps: { D: [[0.2, 1, 0], [0.4, 0, -0.6], [0.4, 0, -0.6]], E: [[-0.5, -0.4, 1], [-1, 0, 0.3], [-1, 0, 0.3]] },
};

/* lê um corpo no descanso: onde estão as juntas e como cada osso está virado, já no espaço do mascote */
function ler(corpo) {
  const { modelo } = corpo, ossos = {}, lugar = {}, giro = {}, pai = {};
  modelo.updateMatrixWorld(true);
  const inverso = modelo.matrixWorld.clone().invert(), m = new THREE.Matrix4(), e = new THREE.Vector3();
  const guardar = (o) => { ossos[o.name] = o; lugar[o.name] = new THREE.Vector3(); giro[o.name] = Q(); m.multiplyMatrices(inverso, o.matrixWorld).decompose(lugar[o.name], giro[o.name], e); };
  modelo.traverse((o) => { if (o.isBone) guardar(o); });
  for (const n in ossos) pai[n] = ossos[n].parent?.isBone ? ossos[n].parent.name : null;
  if (!ossos.OMBRO_D || !ossos.CABECA) throw new Error('corpo sem ossos');
  return { modelo, ossos, lugar, giro, pai };
}
const direcao = (c, lado, [a, b]) => c.lugar[`${b}_${lado}`].clone().sub(c.lugar[`${a}_${lado}`]).normalize();
function base(dir, virado) {
  const r = V(virado); r.addScaledVector(dir, -r.dot(dir)).normalize();
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, dir, r.clone().cross(dir)));
}

/* `corpoPose` pode ser o único (a página abriu já na pose): aí ele só mexe o braço e a cabeça */
export function criarGesto(corpoParado, corpoPose) {
  const a = corpoParado && ler(corpoParado), b = ler(corpoPose), cam = {};   // cam: o giro que leva cada trecho do parado até a pose
  if (a) for (const lado of 'DE') TRECHOS.forEach((t, i) => {
    const q = base(direcao(b, lado, t), VIRADO.biceps[lado][i]).multiply(base(direcao(a, lado, t), VIRADO.parado[lado][i]).invert());
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const s = Math.sqrt(Math.max(1e-9, 1 - q.w * q.w));
    cam[`${t[0]}_${lado}`] = { eixo: new THREE.Vector3(q.x / s, q.y / s, q.z / s), angulo: 2 * Math.acos(Math.min(1, q.w)), volta: q.clone().invert() };
  });
  const dobra = direcao(b, 'D', TRECHOS[0]).cross(direcao(b, 'D', TRECHOS[1])).normalize();   // o eixo do cotovelo do bíceps

  function mexer(c, k, daPose, rosca, cabeca) {
    const mundo = {}, q = Q(), extra = Q();
    for (const n of ['TRONCO', 'CABECA', ...['D', 'E'].flatMap((l) => ['OMBRO_', 'COTOVELO_', 'PULSO_', 'MAO_'].map((x) => x + l))]) {
      if (!c.ossos[n]) continue;
      q.identity();
      if (n === 'CABECA') q.setFromEuler(new THREE.Euler(cabeca[0], cabeca[1], cabeca[2], 'YXZ'));
      const osso = n.startsWith('MAO_') ? n.replace('MAO', 'PULSO') : n;
      if (cam[osso]) { q.setFromAxisAngle(cam[osso].eixo, cam[osso].angulo * k); if (daPose) q.multiply(cam[osso].volta); }
      if (rosca && (osso === 'COTOVELO_D' || osso === 'PULSO_D')) q.premultiply(extra.setFromAxisAngle(dobra, rosca));
      mundo[n] = q.clone().multiply(c.giro[n]);
      const pai = c.pai[n];
      c.ossos[n].quaternion.copy(pai ? (mundo[pai] ?? c.giro[pai]).clone().invert().multiply(mundo[n]) : mundo[n]);
    }
  }
  /* k: 0 é parado, 1 é a pose. `rosca`: quanto o cotovelo dobra a mais (rad). `cabeca`: [baixar, virar, tombar] em rad */
  return function por(k, rosca = 0, cabeca = [0, 0, 0]) {
    const naPose = !a || k >= 0.5;
    if (a) a.modelo.visible = !naPose;
    b.modelo.visible = naPose;
    if (naPose) mexer(b, a ? k : 1, true, rosca * Math.min(1, Math.max(0, k)), cabeca); else mexer(a, k, false, 0, cabeca);
  };
}

/* ---------- o tempo da emoção (ms) ---------- */
const SOBE = [90, 640], DESCE = [2550, 2950];
export const DURA_EMOCAO = 3000;
const prender = (v) => Math.min(1, Math.max(0, v)), trecho = (t, [a, b]) => prender((t - a) / (b - a));
const onda = (t, a, b) => Math.sin(Math.PI * trecho(t, [a, b])), rampa = (t, a, b) => { const x = trecho(t, [a, b]); return x * x * (3 - 2 * x); };

/* onde ele está no instante t. `naPose`: ele já descansa na pose (não sobe nem desce os braços) */
export function instante(t, naPose = false) {
  const s = trecho(t, SOBE), d = trecho(t, DESCE), x = s - 1;
  const sobe = s <= 0 ? 0 : 1 + 1.9 * x ** 3 + 0.9 * x ** 2;   // chega rápido, passa um pouco e assenta
  const desce = d < 0.5 ? 4 * d ** 3 : 1 - (2 - 2 * d) ** 3 / 2;
  const olha = rampa(t, 520, 800) * (1 - rampa(t, 1750, 2050));
  const y = 1 - 0.035 * onda(t, 0, 150) + 0.025 * onda(t, 150, 430) - 0.03 * onda(t, 455, 680);
  return {
    k: naPose ? 1 : sobe * (1 - desce),
    pulo: 0.065 * onda(t, 110, 460), estica: y,
    rosca: -0.2 * onda(t, 780, 1140) + 0.06 * onda(t, 1060, 1300) - 0.2 * onda(t, 1240, 1600) + 0.06 * onda(t, 1520, 1800),
    cabeca: [0.05 * olha, -0.34 * olha, 0.07 * olha],
  };
}
