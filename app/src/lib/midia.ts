/* Fotos e vídeos da comunidade.
   O estado do app guarda só a referência (id, tipo e medidas); o endereço do arquivo fica aqui, por id, no aparelho,
   para o estado não engordar a cada foto. No celular o arquivo é copiado para a pasta do app. No navegador (modo
   demonstração) a foto é reduzida e guardada como data URI, e vídeos muito grandes são recusados. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, Platform } from 'react-native';
import { pedirUpload } from '../api/social';
import type { Midia } from '../tipos';

export const MAX_MIDIAS = 4;   // o mínimo; sobe com o nível da conta (lib/beneficios.ts)

const CHAVE = 'yy.midia.';
const LIMITE_VIDEO_WEB = 3_000_000;   // caracteres do data URI: acima disso o navegador não guardaria
const LIMITE_GIF = 8 * 1024 * 1024;   // um GIF nas publicações: até 8 MB

/* o arquivo escolhido é um GIF? (pelo tipo, pelo nome ou pelo endereço) */
const ehGif = (a: ImagePicker.ImagePickerAsset): boolean =>
  (a.mimeType ?? '').toLowerCase() === 'image/gif' || /\.gif$/i.test(a.fileName ?? '') || /\.gif($|\?)/i.test(a.uri) || a.uri.startsWith('data:image/gif');
const uris = new Map<string, string>();

/* espera uma etapa por no máximo `ms`; passou disso, desiste com a mensagem (2026-12-04: a troca da capa ficava "carregando sem
   parar" quando o servidor não respondia, sem nunca avisar nada) */
export function comPrazo<T>(p: Promise<T>, ms: number, mensagem: string): Promise<T> {
  return new Promise<T>((ok, falha) => {
    const relogio = setTimeout(() => falha(new Error(mensagem)), ms);
    p.then((v) => { clearTimeout(relogio); ok(v); }, (e) => { clearTimeout(relogio); falha(e); });
  });
}

const novoId = (): string => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ---------- navegador: reduz a foto antes de guardar ---------- */
function reduzirNoNavegador(uri: string, maxLado = 1080, qualidade = 0.72): Promise<{ uri: string; largura: number; altura: number }> {
  return new Promise((resolve) => {
    const g = globalThis as unknown as { document?: { createElement: (t: string) => any }; Image?: new () => any };
    if (!g.document || !g.Image) { resolve({ uri, largura: 0, altura: 0 }); return; }
    const img = new g.Image();
    img.onload = () => {
      const k = Math.min(1, maxLado / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * k));
      const h = Math.max(1, Math.round(img.height * k));
      const tela = g.document!.createElement('canvas');
      tela.width = w;
      tela.height = h;
      tela.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve({ uri: tela.toDataURL('image/jpeg', qualidade), largura: w, altura: h });
    };
    img.onerror = () => resolve({ uri, largura: 0, altura: 0 });
    img.src = uri;
  });
}

/* ---------- celular: copia o arquivo para a pasta do app, que não é limpa como o cache ---------- */
async function copiarParaOApp(uri: string, id: string, ext: string): Promise<string> {
  try {
    const pasta = new Directory(Paths.document, 'midia');
    pasta.create({ idempotent: true, intermediates: true });
    const destino = new File(pasta, `${id}.${ext}`);
    await new File(uri).copy(destino);
    return destino.uri;
  } catch {
    return uri;   // se não deu para copiar, fica com o endereço original
  }
}

const extensao = (a: ImagePicker.ImagePickerAsset, video: boolean): string => {
  const doNome = a.fileName?.split('.').pop();
  if (doNome && doNome.length <= 5) return doNome.toLowerCase();
  const doTipo = a.mimeType?.split('/').pop();
  return doTipo && doTipo.length <= 5 ? doTipo : video ? 'mp4' : 'jpg';
};

/* `parada`: a imagem fica sempre parada, mesmo que seja um GIF (a capa: só foto) */
async function guardar(a: ImagePicker.ImagePickerAsset, parada = false): Promise<Midia> {
  const video = a.type === 'video' || (a.mimeType ?? '').startsWith('video');
  const id = novoId();
  let uri = a.uri;
  let largura = a.width || 0;
  let altura = a.height || 0;

  if (Platform.OS === 'web') {
    if (video) {
      if (uri.startsWith('data:') && uri.length > LIMITE_VIDEO_WEB) throw new Error('No navegador, vídeos grandes não cabem no modo demonstração. Escolha um vídeo menor.');
    } else if (ehGif(a) && !parada) {
      /* GIF fica como veio: reduzir pelo canvas o deixaria parado (só o primeiro quadro) */
      if (uri.startsWith('data:') && uri.length > LIMITE_GIF * 1.37) throw new Error('Esse GIF passa de 8 MB. Escolha um GIF menor.');
    } else {
      const r = await reduzirNoNavegador(uri);
      uri = r.uri;
      if (r.largura) { largura = r.largura; altura = r.altura; }
    }
  } else {
    uri = await copiarParaOApp(uri, id, extensao(a, video));
  }

  uris.set(id, uri);
  AsyncStorage.setItem(CHAVE + id, uri).catch(() => {});   // sem espaço no navegador: a mídia vale só até recarregar
  return { id, tipo: video ? 'video' : 'imagem', largura, altura, duracao: video && a.duration ? Math.max(1, Math.round(a.duration / 1000)) : undefined };
}

/* abre a galeria (ou a câmera) e devolve as referências já guardadas; lista vazia se a pessoa cancelar */
export async function escolherMidia(origem: 'galeria' | 'camera', limite: number): Promise<Midia[]> {
  if (limite <= 0) return [];
  let resultado: ImagePicker.ImagePickerResult;
  if (origem === 'camera') {
    const permissao = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissao.granted) throw new Error('Permita o uso da câmera nas configurações do aparelho para tirar fotos.');
    resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 0.7, videoMaxDuration: 60 });
  } else {
    resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: limite > 1,
      selectionLimit: limite,
      quality: 0.7,
      videoMaxDuration: 60,
    });
  }
  if (resultado.canceled) return [];
  const saida: Midia[] = [];
  for (const a of resultado.assets.slice(0, limite)) saida.push(await guardar(a));
  return saida;
}

/* uma foto já pronta (a da câmera com o mascote, public/foto.html), que chega como data URI: guarda e devolve a referência */
export async function guardarFotoPronta(dataUri: string, largura: number, altura: number): Promise<Midia> {
  const id = novoId();
  let uri = dataUri;
  if (Platform.OS === 'web') {
    const r = await reduzirNoNavegador(dataUri, 1440, 0.82);
    uri = r.uri;
    if (r.largura) { largura = r.largura; altura = r.altura; }
  } else {
    const bin = atob(dataUri.slice(dataUri.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const pasta = new Directory(Paths.document, 'midia');
    pasta.create({ idempotent: true, intermediates: true });
    const destino = new File(pasta, `${id}.jpg`);
    destino.write(bytes);
    uri = destino.uri;
  }
  uris.set(id, uri);
  AsyncStorage.setItem(CHAVE + id, uri).catch(() => {});
  return { id, tipo: 'imagem', largura, altura };
}

/* foto de perfil: uma imagem só, recortada em quadrado; devolve a referência guardada, ou null se a pessoa cancelar */
export async function escolherFoto(origem: 'galeria' | 'camera', aspecto: [number, number] = [1, 1]): Promise<Midia | null> {
  let resultado: ImagePicker.ImagePickerResult;
  if (origem === 'camera') {
    const permissao = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissao.granted) throw new Error('Permita o uso da câmera nas configurações do aparelho para tirar a foto.');
    resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: aspecto, quality: 0.7 });
  } else {
    resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: aspecto, quality: 0.7 });
  }
  if (resultado.canceled || !resultado.assets[0]) return null;
  return guardar(resultado.assets[0]);
}

/* a capa do perfil e a dos clubes e desafios: uma FOTO larga (16:9), recortada e comprimida como as outras fotos.
   Desde 2026-12-15 (pedido do dono, "deixe somente foto mesmo, para deixar o app mais leve") a capa não é mais GIF nem vídeo:
   no navegador um GIF vira foto parada (o primeiro quadro); no celular o GIF é recusado com um aviso. */
export async function escolherCapa(): Promise<Midia | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.7 });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  if (Platform.OS !== 'web' && ehGif(a)) throw new Error('A capa aceita só foto. Escolha uma imagem que não seja GIF.');
  return guardar(a, true);
}

/* No navegador a foto fica guardada como data URI. Ela vira arquivo aqui, sem `fetch`: a política de conteúdo do app (CSP,
   ligada desde 2026-11-11) não deixa o `fetch` ler `data:`, e por isso a foto de perfil (e as fotos dos posts) não subia. */
function dataUriParaBlob(uri: string): Blob {
  const virgula = uri.indexOf(',');
  const cabeca = uri.slice(5, virgula);                       // ex.: "image/jpeg;base64"
  const tipo = cabeca.split(';')[0] || 'application/octet-stream';
  const dados = uri.slice(virgula + 1);
  if (!cabeca.includes(';base64')) return new Blob([decodeURIComponent(dados)], { type: tipo });
  const bin = atob(dados);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

/* sobe a foto ou o vídeo para o servidor e devolve a referência com a url pública, para os outros verem.
   Se já foi enviada, devolve como está. */
export async function enviarMidia(m: Midia): Promise<Midia> {
  if (m.url) return m;
  let uri = uris.get(m.id) ?? null;
  if (!uri) { try { uri = await AsyncStorage.getItem(CHAVE + m.id); } catch { /* sem leitura */ } }
  if (!uri) throw new Error('Não encontrei a foto neste aparelho. Escolha de novo.');
  let corpo: Blob;
  try { corpo = uri.startsWith('data:') ? dataUriParaBlob(uri) : await (await fetch(uri)).blob(); } catch { throw new Error('Não foi possível ler o arquivo.'); }
  /* o GIF sobe como .gif (senão viraria um "jpg" que o navegador ainda anima, mas o nome mentiria); o resto, como antes */
  const gif = m.tipo === 'imagem' && (corpo.type === 'image/gif' || /\.gif($|\?)/i.test(uri));
  const ext = m.tipo === 'video' ? 'mp4' : gif ? 'gif' : 'jpg';
  const { url_envio, url } = await comPrazo(pedirUpload(m.tipo, ext), 75_000, 'O servidor não respondeu. Tente de novo em alguns minutos.');
  let resposta: Response;
  try {
    /* o vídeo sobe sempre como video/mp4 (o do iPhone vem como "quicktime", que o armazenamento pode recusar; o conteúdo, H.264,
       toca igual). E o arquivo nunca muda (cada envio tem um nome novo): o navegador pode guardá-lo por um ano, e a capa e as
       fotos aparecem na hora nas próximas visitas, em vez de baixar de novo */
    const tipo = m.tipo === 'video' ? 'video/mp4' : gif ? 'image/gif' : corpo.type || 'image/jpeg';
    const parar = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const relogio = setTimeout(() => parar?.abort(), 120_000);   // a conexão caiu no meio: desiste em 2 minutos
    try {
      resposta = await fetch(url_envio, { method: 'PUT', headers: { 'Content-Type': tipo, 'cache-control': 'max-age=31536000' }, body: corpo, signal: parar?.signal });
    } finally { clearTimeout(relogio); }
  } catch { throw new Error('Sem conexão para enviar a foto. Tente de novo.'); }
  if (!resposta.ok) {
    /* o armazenamento diz o motivo: grande demais, ou um tipo de arquivo que ele não aceita (dá para saber o que houve) */
    const texto = await resposta.text().catch(() => '');
    if (resposta.status === 413 || /too large|size/i.test(texto)) throw new Error('Esse arquivo é grande demais para enviar. Escolha um menor.');
    if (/mime|type/i.test(texto)) throw new Error('Esse tipo de arquivo não foi aceito no envio. Escolha outro.');
    throw new Error(`Não foi possível enviar a foto agora (erro ${resposta.status}). Tente de novo.`);
  }
  return { ...m, url };
}

/* apaga o arquivo e a referência (ao apagar uma publicação ou descartar um rascunho) */
export function removerMidia(ids: string[]): void {
  for (const id of ids) {
    const uri = uris.get(id);
    uris.delete(id);
    AsyncStorage.removeItem(CHAVE + id).catch(() => {});
    if (uri && Platform.OS !== 'web' && uri.startsWith('file:')) {
      try { new File(uri).delete(); } catch { /* já não existia */ }
    }
  }
}

/* a imagem que acabou de subir aparece na hora, sem piscar enquanto o endereço novo é baixado: no navegador, o endereço passa a
   mostrar a cópia que já está na memória (até recarregar); no celular, ela é baixada antes de entrar na tela */
export async function mostrarSemBaixar(url: string, id: string): Promise<void> {
  const uri = uris.get(id);
  if (Platform.OS === 'web') { if (uri?.startsWith('data:')) uris.set(url, uri); return; }
  await comPrazo(Image.prefetch(url), 10_000, '').catch(() => false);
}

/* o que dá para mostrar já, sem esperar: a cópia da memória, se houver (serve para um id daqui ou para um endereço) */
export const uriNaMemoria = (idOuUrl: string): string | null => uris.get(idOuUrl) ?? null;

/* endereço do arquivo de uma mídia, carregado do aparelho quando precisa */
export function useUriMidia(id: string, url?: string): string | null {
  const [uri, setUri] = useState<string | null>(uris.get(id) ?? null);
  useEffect(() => {
    const emMemoria = uris.get(id);
    if (emMemoria) { setUri(emMemoria); return undefined; }
    let vivo = true;
    AsyncStorage.getItem(CHAVE + id)
      .then((v) => { if (v) uris.set(id, v); if (vivo) setUri(v); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [id]);
  /* o arquivo local, se existir; senão o do servidor (posts de outras pessoas). Uma foto de prato achada na busca da Dieta
     (desde 2026-12-21) não é arquivo do aparelho: o "id" dela já é o endereço da foto */
  return uri ?? url ?? (/^https?:\/\//.test(id) ? id : null);
}
