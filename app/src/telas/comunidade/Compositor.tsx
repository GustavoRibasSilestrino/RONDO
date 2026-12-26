/* Nova publicação em tela cheia: Cancelar e Publicar no alto; o destino (feed geral ou um dos seus clubes); um SUBTÍTULO (o
   assunto da publicação, gravado no campo `destaque`) e o texto; logo abaixo, só quatro ferramentas (pedido do dono, 2026-11-18):
   foto da galeria, câmera, treino (desde 2026-12-26, anexa a imagem de um treino concluído: ImagemConcluido.tsx), refeição (o resumo de uma refeição registrada na
   Dieta) e @ (busca uma pessoa e põe o @ dela no texto). Embaixo delas, a foto com o mascote (pedido do dono, 2026-12-22): abre a
   câmera com ele em 3D (telas/mascote/FotoComMascote.tsx) e a foto entra na publicação.
   Se a pessoa fechar sem publicar, o rascunho fica guardado até a próxima vez. */
import React, { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listarClubes, publicarPost, type TreinoPost } from '../../api/social';
import { ImagemConcluido } from '../../componentes/ImagemConcluido';
import { useAviso } from '../../componentes/Estrutura';
import { Janela } from '../../componentes/Janela';
import { Icone } from '../../componentes/Icone';
import { FOTOS_MASCOTE } from '../../componentes/PalcoMascote';
import { Botao, T } from '../../componentes/Ui';
import { dataCurta, fmt } from '../../lib/datas';
import { arrobaDe } from './util';
import { refeicoesDe } from '../../lib/refeicoes';
import { treinoDoFeito } from '../../lib/treinoPost';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { useConta } from '../../lib/beneficios';
import { useLayoutLargo } from '../../lib/largura';
import { enviarMidia, escolherMidia, removerMidia } from '../../lib/midia';
import { cores, larguraMax, FONTE, estilos } from '../../tema';
import type { Midia } from '../../tipos';
import { FotoComMascote } from '../mascote/FotoComMascote';
import { Avatar } from './Avatar';
import { Miniatura } from './Midia';
import { EscolherPessoa } from './EscolherPessoa';
import { DeslizarParaVoltar } from '../../componentes/Deslizar';

const LIMITE_TEXTO = 600;
const LIMITE_SUBTITULO = 120;

export function Compositor({ aberto, aoFechar, grupoInicial, midiaInicial }: { aberto: boolean; aoFechar: () => void; grupoInicial: number | null; midiaInicial?: Midia | null }) {
  const { estado, atualizarSocial } = useLoja();
  const avisar = useAviso();
  const insets = useSafeAreaInsets();
  const { largo } = useLayoutLargo();   // computador: as opções vão para os cantos da tela
  const meusGrupos = useLista((cursor) => listarClubes({ meus: true, antes: cursor }), [], aberto).itens;
  const nome = estado.usuario?.nome ?? 'Você';

  const [texto, setTexto] = useState('');
  const [subtitulo, setSubtitulo] = useState('');
  const [escolherTreino, setEscolherTreino] = useState(false);
  const [marcar, setMarcar] = useState(false);
  const [escolherRefeicao, setEscolherRefeicao] = useState(false);
  const [comMascote, setComMascote] = useState(false);
  const [midia, setMidia] = useState<Midia[]>([]);
  const [treino, setTreino] = useState<TreinoPost | null>(null);   // o treino anexado
  const [destino, setDestino] = useState<number | null>(grupoInicial);
  const [origem, setOrigem] = useState<'galeria' | 'camera' | null>(null);   // qual botão está esperando o seletor
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  /* garantia de saída: o Modal só se desmonta quando o sistema avisa o fim da animação; passados 400 ms, sai de qualquer jeito */
  const [montada, setMontada] = useState(aberto);
  useEffect(() => {
    if (aberto) { setMontada(true); setDestino(grupoInicial); setErro(''); return undefined; }
    const t = setTimeout(() => setMontada(false), 400);
    return () => clearTimeout(t);
  }, [aberto, grupoInicial]);

  /* a foto que já veio pronta (tirada com o mascote, pelo provador ou pelo perfil) */
  useEffect(() => { if (aberto && midiaInicial) setMidia((atual) => (atual.some((m) => m.id === midiaInicial.id) ? atual : [...atual, midiaInicial])); }, [aberto, midiaInicial]);

  const pode = (texto.trim().length > 0 || subtitulo.trim().length > 0 || midia.length > 0 || !!treino) && origem === null && !enviando;
  const { limites } = useConta();
  const MAX_MIDIAS = limites.midias;
  const cheio = midia.length >= MAX_MIDIAS;

  const adicionar = async (de: 'galeria' | 'camera') => {
    if (cheio || origem) return;
    setErro('');
    setOrigem(de);
    try {
      const novos = await escolherMidia(de, MAX_MIDIAS - midia.length);
      setMidia((atual) => [...atual, ...novos].slice(0, MAX_MIDIAS));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir a mídia agora. Tente de novo.');
    } finally {
      setOrigem(null);
    }
  };

  const tirar = (m: Midia) => {
    removerMidia([m.id]);
    setMidia((atual) => atual.filter((x) => x.id !== m.id));
  };

  const descartar = () => {
    removerMidia(midia.map((m) => m.id));
    setMidia([]);
    setTreino(null);
    setTexto('');
    setSubtitulo('');
    setErro('');
  };

  /* põe um trecho no fim do texto (o resumo da refeição, o @ de alguém), sem passar do limite */
  const acrescentar = (trecho: string, separador: string) =>
    setTexto((t) => (t.trim() ? `${t.replace(/\s+$/, '')}${separador}${trecho}` : trecho).slice(0, LIMITE_TEXTO));
  /* os treinos que dá para compartilhar: só os concluídos, do mais novo para o mais antigo */
  const feitos = [...estado.treinos].reverse().slice(0, 12).map((t) => ({ chave: String(t.inicio), dia: dataCurta(t.data), treino: treinoDoFeito(t) }));
  /* as refeições registradas nos últimos 7 dias, da mais nova para a mais antiga */
  const refeicoes = Object.keys(estado.refeicoes ?? {}).sort().reverse().slice(0, 7).flatMap((dia) =>
    refeicoesDe(estado).map((r) => {
      const lista = (estado.refeicoes[dia] ?? []).filter((x) => x.refeicao === r.id);
      return { dia, nome: r.nome, kcal: lista.reduce((t, x) => t + x.kcal, 0), alimentos: lista.map((x) => x.alimento) };
    }).filter((x) => x.alimentos.length).reverse());
  const resumoRefeicao = (x: (typeof refeicoes)[number]) => `${x.nome}: ${x.alimentos.join(', ')} · ${fmt(x.kcal)} kcal`;

  const publicar = async () => {
    if (!pode) return;
    setEnviando(true);
    setErro('');
    try {
      const enviadas = [];
      for (const m of midia) enviadas.push(await enviarMidia(m));   // sobe as fotos antes, para os outros verem
      await publicarPost({ texto: texto.trim(), destaque: subtitulo.trim() || undefined, midia: enviadas.length ? enviadas : undefined, treino, clubeId: destino });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível publicar agora. Tente de novo.');
      setEnviando(false);
      return;
    }
    setEnviando(false);
    setTexto('');
    setSubtitulo('');
    setMidia([]);
    setTreino(null);
    aoFechar();
    void atualizarSocial(true);
    avisar(destino ? 'Publicado no clube.' : 'Publicado no feed.');
  };

  if (!montada && !aberto) return null;
  const rascunho = texto.length > 0 || subtitulo.length > 0 || midia.length > 0 || !!treino;

  const botaoFechar = (
    <Pressable accessibilityRole="button" accessibilityLabel="Cancelar e fechar" onPress={aoFechar} hitSlop={10} style={({ pressed }) => [st.cancelar, pressed && { opacity: 0.6 }]}>
      <T tam={largo ? 16 : 15} peso="400">Cancelar</T>
    </Pressable>
  );
  const botaoPublicar = <Botao pequeno titulo="Publicar" aoPressionar={publicar} desabilitado={!pode} carregando={enviando} />;
  const ferramentas = (
    <>
      <Ferramenta grande={largo} icone="imagem" rotulo="Foto ou vídeo da galeria" ocupado={origem === 'galeria'} desabilitado={cheio || origem === 'camera'} aoTocar={() => adicionar('galeria')} />
      <Ferramenta grande={largo} icone="camera" rotulo="Câmera" ocupado={origem === 'camera'} desabilitado={cheio || origem === 'galeria'} aoTocar={() => adicionar('camera')} />
      <Ferramenta grande={largo} icone="halter" rotulo="Compartilhar um treino" ocupado={false} desabilitado={false} aoTocar={() => { if (feitos.length) setEscolherTreino(true); else avisar('Conclua um treino na aba Treinos para compartilhar aqui.'); }} />
      <Ferramenta grande={largo} icone="salada" rotulo="Adicionar uma refeição" ocupado={false} desabilitado={false} aoTocar={() => { if (refeicoes.length) setEscolherRefeicao(true); else avisar('Você ainda não registrou nenhuma refeição na Dieta.'); }} />
      <Ferramenta grande={largo} icone="arroba" rotulo="Marcar alguém" ocupado={false} desabilitado={false} aoTocar={() => setMarcar(true)} />
    </>
  );

  return (
    <Modal visible={aberto} animationType="slide" onRequestClose={aoFechar} statusBarTranslucent>
      <DeslizarParaVoltar aoVoltar={aoFechar}>
      <View style={st.tela}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, width: '100%', maxWidth: larguraMax }}>
          <View style={[st.coluna, { paddingTop: insets.top + 10 }]}>
            <View style={st.barra}>
              <View style={{ flex: 1, alignItems: 'flex-start' }}>{largo ? null : botaoFechar}</View>
              <T tam={16} peso="500" linhas={1} style={{ flexShrink: 1, paddingHorizontal: 8 }}>Nova publicação</T>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>{largo ? null : botaoPublicar}</View>
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={st.corpo} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={st.autor}>
                <Avatar nome={nome} voce tamanho={44} />
                <View style={{ flex: 1 }}>
                  <T tam={16} peso="500">{nome}</T>
                  <T tam={12.5} cor={cores.texto2}>Publicar em</T>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.destinos} keyboardShouldPersistTaps="handled">
                <Destino nome="Feed geral" ativo={destino === null} aoTocar={() => setDestino(null)} />
                {meusGrupos.map((g) => <Destino key={g.id} nome={g.nome} ativo={destino === g.id} aoTocar={() => setDestino(g.id)} />)}
              </ScrollView>

              <TextInput
                value={subtitulo}
                onChangeText={setSubtitulo}
                maxLength={LIMITE_SUBTITULO}
                placeholder="Adicione um subtítulo"
                placeholderTextColor={cores.placeholder}
                selectionColor={cores.destaque}
                accessibilityLabel="Subtítulo da publicação"
                returnKeyType="next"
                style={st.subtitulo}
              />
              <TextInput
                value={texto}
                onChangeText={setTexto}
                multiline
                maxLength={LIMITE_TEXTO}
                placeholder="O que você fez hoje?"
                placeholderTextColor={cores.placeholder}
                selectionColor={cores.destaque}
                accessibilityLabel="Texto da publicação"
                style={st.texto}
              />
              {/* as ferramentas, logo abaixo do texto (no celular e no computador; pedido do dono, 2026-11-18): foto, câmera, treino e @ */}
              <View style={st.linhaFerramentas}>
                {ferramentas}
                <View style={{ flex: 1 }} />
                <T tam={11.5} mono cor={texto.length > LIMITE_TEXTO - 40 ? cores.alerta : cores.texto3}>{midia.length ? `${midia.length}/${MAX_MIDIAS} mídias · ` : ''}{texto.length}/{LIMITE_TEXTO}</T>
              </View>

              {treino ? (
                <View style={{ marginBottom: 14, alignSelf: 'flex-start' }}>
                  <ImagemConcluido treino={treino} />
                  <Pressable accessibilityRole="button" accessibilityLabel="Tirar o treino da publicação" onPress={() => setTreino(null)} hitSlop={9} style={st.x}><Icone nome="fechar" tamanho={14} cor="#ffffff" /></Pressable>
                </View>
              ) : null}

              {!cheio ? (
                <Pressable
                  accessibilityRole="button" accessibilityLabel={estado.personagem ? `Tirar foto com ${estado.personagem.nome}` : 'Tirar foto com o personal'} onPress={() => setComMascote(true)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.comMascote, (pressed || hovered) && { backgroundColor: `rgba(${cores.tinta},0.12)` }]}
                >
                  <View style={st.rosto}><Image source={FOTOS_MASCOTE.homem.rosto} resizeMode="cover" style={{ width: 44, height: 44 }} accessibilityIgnoresInvertColors /></View>
                  <T tam={14.5} peso="400" linhas={1} style={{ flex: 1 }}>{estado.personagem ? `Tirar foto com ${estado.personagem.nome}` : 'Tirar foto com o personal'}</T>
                  <Icone nome="camera" tamanho={20} cor={cores.texto} />
                </Pressable>
              ) : null}

              {midia.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.miniaturas} keyboardShouldPersistTaps="handled">
                  {midia.map((m) => (
                    <View key={m.id} style={st.tile}>
                      <Miniatura m={m} style={{ width: 132, height: 132, borderRadius: 16 }} />
                      <Pressable accessibilityRole="button" accessibilityLabel="Remover da publicação" onPress={() => tirar(m)} hitSlop={8} style={st.x}>
                        <Icone nome="fechar" tamanho={14} cor="#ffffff" />
                      </Pressable>
                    </View>
                  ))}
                  {!cheio ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Adicionar mais fotos ou vídeos" onPress={() => adicionar('galeria')} style={st.mais}>
                      <Icone nome="mais" tamanho={26} cor={cores.destaque2} />
                    </Pressable>
                  ) : null}
                </ScrollView>
              ) : null}

              {erro ? (
                <View style={st.erro} accessibilityLiveRegion="polite" accessibilityRole="alert">
                  <Icone nome="alerta" tamanho={16} cor={cores.erro} />
                  <T tam={13} cor={cores.erro} style={{ flex: 1, lineHeight: 18 }}>{erro}</T>
                </View>
              ) : null}

              {rascunho ? (
                <Pressable accessibilityRole="button" onPress={descartar} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
                  <T tam={13} cor={cores.texto2} style={{ textDecorationLine: 'underline' }}>Descartar rascunho</T>
                </Pressable>
              ) : null}
            </ScrollView>

          </View>
        </KeyboardAvoidingView>

        {/* computador: Cancelar e Publicar nos cantos de cima; as ferramentas ficam logo abaixo do texto, como no celular */}
        {largo ? (
          <>
            <View style={[st.cantoEsq, { top: insets.top + 24 }]}>{botaoFechar}</View>
            <View style={[st.cantoDir, { top: insets.top + 24 }]}>{botaoPublicar}</View>
          </>
        ) : null}
      </View>
      </DeslizarParaVoltar>

      {/* treino: um dos últimos concluídos vira a imagem da publicação */}
      <Janela aberta={escolherTreino} aoFechar={() => setEscolherTreino(false)} titulo="Treinos concluídos" subtitulo="Escolha um. Na publicação aparece só a imagem de concluído.">
        <View>
          {feitos.map((x, i) => (
            <Pressable key={x.chave} accessibilityRole="button" onPress={() => { setTreino(x.treino); setEscolherTreino(false); }} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.opcaoTreino, i > 0 && st.divisa, (pressed || hovered) && { opacity: 0.7 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T tam={16} linhas={1}>{x.treino.nome}</T>
                <T tam={13} cor={cores.texto2} linhas={1}>{x.dia}, {x.treino.minutos} min</T>
              </View>
              <Icone nome="setaDireita" tamanho={17} cor={cores.texto3} />
            </Pressable>
          ))}
        </View>
      </Janela>

      {/* refeição: uma das registradas na Dieta vira uma linha no texto */}
      <Janela aberta={escolherRefeicao} aoFechar={() => setEscolherRefeicao(false)} titulo="Adicionar uma refeição">
        <View>
          {refeicoes.map((x, i) => (
            <Pressable key={`${x.dia}-${x.nome}-${i}`} accessibilityRole="button" onPress={() => { acrescentar(resumoRefeicao(x), '\n\n'); setEscolherRefeicao(false); }} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.opcaoTreino, i > 0 && st.divisa, (pressed || hovered) && { opacity: 0.7 }]}>
              <Icone nome="salada" tamanho={20} cor={cores.texto} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T tam={15} peso="500" linhas={1}>{x.nome} · {dataCurta(x.dia)}</T>
                <T tam={12.5} cor={cores.texto2} linhas={1}>{x.alimentos.join(', ')} · {fmt(x.kcal)} kcal</T>
              </View>
            </Pressable>
          ))}
        </View>
      </Janela>

      <FotoComMascote aberta={comMascote} aoFechar={() => setComMascote(false)} aoUsar={(m) => { setComMascote(false); setMidia((atual) => [...atual, m].slice(0, MAX_MIDIAS)); }} />
      <EscolherPessoa aberta={marcar} aoFechar={() => setMarcar(false)} titulo="Marcar alguém" aoEscolher={(p) => { acrescentar(`@${p.arroba ?? arrobaDe(p.nome)} `, ' '); setMarcar(false); }} />
    </Modal>
  );
}

function Destino({ nome, ativo, aoTocar }: { nome: string; ativo: boolean; aoTocar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: ativo }} onPress={aoTocar} style={[st.destino, ativo && st.destinoAtivo]}>
      <T tam={13} peso={ativo ? '500' : '300'} cor={ativo ? '#ffffff' : cores.texto2}>{nome}</T>
    </Pressable>
  );
}

function Ferramenta({ icone, rotulo, ocupado, desabilitado, aoTocar, grande }: { icone: 'imagem' | 'camera' | 'halter' | 'salada' | 'arroba'; rotulo: string; ocupado: boolean; desabilitado: boolean; aoTocar: () => void; grande?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desabilitado, busy: ocupado }}
      disabled={desabilitado}
      onPress={aoTocar}
      style={[st.ferramenta, grande && st.ferramentaGrande, { opacity: desabilitado ? 0.4 : 1 }]}
    >
      <Icone nome={icone} tamanho={grande ? 26 : 23} cor={ocupado ? cores.texto3 : cores.destaque2} />
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo, alignItems: 'center' },
  coluna: { flex: 1, width: '100%', maxWidth: larguraMax },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  circulo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha },
  cancelar: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  subtitulo: { color: cores.texto, fontSize: 17, fontFamily: FONTE['500'], paddingVertical: 6, outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  comMascote: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6, paddingLeft: 6, paddingRight: 18, borderRadius: 28, backgroundColor: `rgba(${cores.tinta},0.07)`, alignSelf: 'stretch', maxWidth: 380 },
  rosto: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: '#2b3330' },
  linhaFerramentas: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: cores.linha },
  opcaoTreino: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
  corpo: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  autor: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  destinos: { gap: 8, paddingVertical: 16 },
  destino: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: cores.linha2 },
  destinoAtivo: { backgroundColor: cores.acao, borderColor: cores.acao },   // escolhido: o violeta de ação
  texto: { minHeight: 96, color: cores.texto, fontSize: 17, fontFamily: FONTE['300'], lineHeight: 25, textAlignVertical: 'top', paddingVertical: 4, outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  miniaturas: { gap: 10, paddingTop: 16, paddingBottom: 8 },
  tile: { width: 132, height: 132 },
  x: { position: 'absolute', top: -6, right: -6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#161616', borderWidth: 1, borderColor: cores.linha2 },
  mais: { width: 132, height: 132, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(182,182,182,0.4)', backgroundColor: `rgba(${cores.tom},0.06)` },
  erro: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,107,129,0.35)', backgroundColor: 'rgba(255,107,129,0.08)' },
  ferramentas: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: cores.linha, backgroundColor: 'rgba(5,5,7,0.96)' },
  circuloGrande: { width: 56, height: 56, borderRadius: 28 },
  publicarGrande: { height: 50, paddingHorizontal: 28, borderRadius: 25 },
  ferramentaGrande: { width: 58, height: 58, borderRadius: 29 },
  cantoEsq: { position: 'absolute', left: 28 },
  cantoDir: { position: 'absolute', right: 28 },
  ferramenta: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
}));
