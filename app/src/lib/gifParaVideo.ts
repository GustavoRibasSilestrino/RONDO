/* O GIF da capa vira um vídeo MP4 antes de subir (2026-12-04, pedido do dono: "não está salvando o GIF, e quero que o
   carregamento e o salvamento do GIF fiquem mais rápidos").
   Um GIF guarda cada quadro quase inteiro, sem compressão entre um quadro e o outro: um GIF de capa tem fácil 5 a 8 MB, demora
   para subir e para aparecer no perfil, e o arquivo grande ou o tipo image/gif podem ser recusados pelo armazenamento. O mesmo
   movimento em vídeo H.264 fica de 10 a 20 vezes menor, e a capa em vídeo já toca repetindo, sem som, como um GIF
   (telas/perfil/CapaAnimada.tsx).
   Como: o GIF é lido quadro a quadro aqui mesmo (gifuct-js), cada quadro é montado numa tela respeitando as regras do GIF
   (o que fica e o que some entre um quadro e o outro), reduzido para no máximo 960 px de largura, e passado ao codificador
   de vídeo do próprio navegador (WebCodecs); o mp4-muxer embrulha o resultado num arquivo MP4. Leva poucos segundos.
   Só no navegador. Onde o navegador não tem o codificador (iPhone com iOS antes do 16.4, navegadores antigos) ou algo dá
   errado, devolve null e o GIF sobe como está, igual a antes. */
import { decompressFrames, parseGIF } from 'gifuct-js';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

const LARGURA_MAX = 960;   // a capa aparece com no máximo ~600 px de largura (x1,5 para telas nítidas)

/* os perfis de H.264 que tentamos, do melhor para o mais simples (o Baseline 3.1 só vai até 1280 x 720) */
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42002a', 'avc1.42001f'];

type Codificador = {
  configure: (c: object) => void;
  encode: (quadro: unknown, op?: { keyFrame?: boolean }) => void;
  flush: () => Promise<void>;
  close: () => void;
  encodeQueueSize: number;
};
type Global = {
  VideoEncoder?: { new (init: { output: (pedaco: unknown, meta?: unknown) => void; error: (e: unknown) => void }): Codificador; isConfigSupported: (c: object) => Promise<{ supported?: boolean }> };
  VideoFrame?: new (fonte: unknown, op: { timestamp: number; duration?: number }) => { close: () => void };
  document?: { createElement: (t: 'canvas') => HTMLCanvasElement };
};

const par = (n: number) => Math.max(2, Math.round(n / 2) * 2);   // o H.264 pede largura e altura pares
const folga = () => new Promise((r) => setTimeout(r, 0));

export async function gifParaMp4(arquivo: Blob): Promise<{ video: Blob; largura: number; altura: number; duracaoMs: number } | null> {
  const g = globalThis as unknown as Global;
  if (!g.VideoEncoder || !g.VideoFrame || !g.document) return null;
  try {
    const gif = parseGIF(await arquivo.arrayBuffer());
    const quadros = decompressFrames(gif, true);
    if (quadros.length < 2) return null;   // GIF parado: sobe como imagem
    const L0 = gif.lsd.width, A0 = gif.lsd.height;
    if (!L0 || !A0) return null;
    const escala = Math.min(1, LARGURA_MAX / L0);
    const L = par(L0 * escala), A = par(A0 * escala);

    /* a configuração: a primeira que o navegador aceitar */
    const taxa = Math.min(4_000_000, Math.max(1_200_000, Math.round(L * A * 6)));
    let config: object | null = null;
    for (const codec of CODECS) {
      const c = { codec, width: L, height: A, bitrate: taxa, framerate: 30, avc: { format: 'avc' }, latencyMode: 'quality' };
      try { if ((await g.VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch { /* tenta o próximo */ }
    }
    if (!config) return null;

    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: L, height: A }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
    let falha: unknown = null;
    const codificador = new g.VideoEncoder({
      output: (pedaco, meta) => { muxer.addVideoChunk(pedaco as never, meta as never); },
      error: (e) => { falha = e; },
    });
    codificador.configure(config);

    /* a tela do GIF (no tamanho dele), o pedaço de cada quadro e a tela de saída (já reduzida) */
    const base = g.document.createElement('canvas'); base.width = L0; base.height = A0;
    const cb = base.getContext('2d', { willReadFrequently: true });
    const pedaco = g.document.createElement('canvas');
    const cp = pedaco.getContext('2d');
    const saida = g.document.createElement('canvas'); saida.width = L; saida.height = A;
    const cs = saida.getContext('2d');
    if (!cb || !cp || !cs) { codificador.close(); return null; }
    cs.imageSmoothingEnabled = true;
    cs.imageSmoothingQuality = 'high';

    let tempo = 0;   // em microssegundos
    for (let i = 0; i < quadros.length; i += 1) {
      if (falha) break;
      const q = quadros[i];
      const { left, top, width, height } = q.dims;
      const antes = q.disposalType === 3 ? cb.getImageData(0, 0, L0, A0) : null;   // "volta ao que era" depois deste quadro
      if (width > 0 && height > 0) {
        pedaco.width = width; pedaco.height = height;
        cp.putImageData(new ImageData(new Uint8ClampedArray(q.patch), width, height), 0, 0);
        cb.drawImage(pedaco, left, top);   // por cima do que já está (o transparente do quadro deixa ver o de baixo)
      }
      cs.fillStyle = '#000000';   // onde o GIF é transparente, a capa fica preta
      cs.fillRect(0, 0, L, A);
      cs.drawImage(base, 0, 0, L, A);
      const duracao = Math.max(20, q.delay || 100) * 1000;   // GIF sem tempo: 100 ms (como os navegadores fazem)
      const quadro = new g.VideoFrame(saida, { timestamp: tempo, duration: duracao });
      codificador.encode(quadro, { keyFrame: i % 60 === 0 });
      quadro.close();
      tempo += duracao;
      if (q.disposalType === 2) cb.clearRect(left, top, width, height);   // "apaga" o pedaço depois deste quadro
      else if (antes) cb.putImageData(antes, 0, 0);
      while (codificador.encodeQueueSize > 8) await folga();   // não deixa a fila crescer sem fim
      if (i % 20 === 19) await folga();                         // e deixa a tela respirar
    }
    await codificador.flush();
    codificador.close();
    if (falha) return null;
    muxer.finalize();
    const video = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    if (!video.size || video.size >= arquivo.size) return null;   // não ficou menor: sobe o GIF
    return { video, largura: L, altura: A, duracaoMs: Math.round(tempo / 1000) };
  } catch {
    return null;
  }
}
