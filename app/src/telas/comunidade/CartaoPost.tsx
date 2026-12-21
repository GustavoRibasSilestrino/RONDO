/* Uma publicação: autor, texto, destaque, fotos e vídeos, e as ações (curtir, comentar, compartilhar, apagar a própria). */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { apagarComentario, apagarPost, comentar, darCheers, lerComentarios, tirarCheers } from '../../api/social';
import type { ComentarioSocial, Pessoa, PostSocial } from '../../api/social';
import { MenuDenunciar, type AlvoDenuncia } from '../../componentes/Denunciar';
import { Folha, useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { removerMidia } from '../../lib/midia';
import { useConta } from '../../lib/beneficios';
import { useMovimentoReduzido } from '../../lib/movimento';
import { cores, FONTE, estilos } from '../../tema';
import type { Midia } from '../../tipos';
import { Mascote } from '../../componentes/Mascote';
import { Avatar } from './Avatar';
import { FotoRecortada } from './FotoRecortada';
import { MidiaGrade } from './Midia';
import { BotaoSeguir } from './Seguir';
import { arrobaDe, quando } from './util';

type Props = {
  post: PostSocial;
  aoAbrirGrupo?: () => void;
  aoAbrirMidia: (itens: Midia[], indice: number) => void;
  aoAbrirPerfil?: (autor: Pessoa) => void;
  aoApagar?: (id: number) => void;           // avisa a tela que a publicação saiu do servidor (ou foi denunciada: some para quem denunciou)
  aoBloquear?: (autorId: number) => void;    // a pessoa bloqueou o autor: a tela tira tudo dele da lista
  insta?: boolean;                           // estilo Instagram web: sem cartão, cabeçalho, foto grande, ações e legenda
  timeline?: boolean;                        // sem cartão: foto do autor à esquerda, conteúdo à direita e uma linha entre as publicações
  sangrar?: boolean;                         // dentro de uma lista de ponta a ponta da tela: dá a margem lateral ao conteúdo
  aurora?: boolean;                          // o feed desde 2026-12-21: rostinho e nome em cima, a foto com o recorte dos botões, os cheers e a legenda
};

/* a palavra Cheers, discreta: sobe um pouco, com um único quique leve, e some */
function PuloCheers({ disparo }: { disparo: number }) {
  const reduzido = useMovimentoReduzido();
  const y = useRef(new Animated.Value(0)).current;
  const escala = useRef(new Animated.Value(0)).current;
  const opacidade = useRef(new Animated.Value(0)).current;
  const nativo = Platform.OS !== 'web';

  useEffect(() => {
    if (disparo === 0) return undefined;
    y.setValue(0); escala.setValue(0.85); opacidade.setValue(0);
    const anim = Animated.parallel([
      Animated.sequence([
        Animated.timing(y, { toValue: -30, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: nativo }),
        Animated.timing(y, { toValue: -22, duration: 120, easing: Easing.in(Easing.quad), useNativeDriver: nativo }),
        Animated.timing(y, { toValue: -34, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: nativo }),
      ]),
      Animated.spring(escala, { toValue: 1, friction: 6, tension: 180, useNativeDriver: nativo }),
      Animated.sequence([
        Animated.timing(opacidade, { toValue: 1, duration: 120, useNativeDriver: nativo }),
        Animated.delay(380),
        Animated.timing(opacidade, { toValue: 0, duration: 260, useNativeDriver: nativo }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [disparo, y, escala, opacidade, nativo]);

  if (disparo === 0 || reduzido) return null;
  return (
    <Animated.View pointerEvents="none" style={[st.pulo, { opacity: opacidade, transform: [{ translateY: y }, { scale: escala }] }]}>
      <T tam={11.5} peso="500" cor="#ffffff" style={{ letterSpacing: 0.6 }}>Cheers</T>
    </Animated.View>
  );
}

export function CartaoPost({ post, aoAbrirGrupo, aoAbrirMidia, aoAbrirPerfil, aoApagar, aoBloquear, timeline, insta, sangrar, aurora }: Props) {
  const { estado, commit, atualizarSocial } = useLoja();
  const { limites } = useConta();
  const avisar = useAviso();
  const [comentando, setComentando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [denunciando, setDenunciando] = useState(false);   // o menu de denunciar e bloquear (publicação de outra pessoa)
  const [disparo, setDisparo] = useState(0);   // sobe a cada cheers dado: dispara a animação
  const pop = useRef(new Animated.Value(1)).current;

  /* cheers e comentários vêm do servidor; o toque muda na hora e o servidor confirma em seguida */
  const [curtiu, setCurtiu] = useState(post.curtiu);
  const [cheers, setCheers] = useState(post.cheers);
  const [nComentarios, setNComentarios] = useState(post.comentarios);
  useEffect(() => { setCurtiu(post.curtiu); setCheers(post.cheers); setNComentarios(post.comentarios); }, [post.curtiu, post.cheers, post.comentarios]);
  const ocupado = useRef(false);

  const meu = post.meu;
  const nomeGrupo = post.clube?.nome;
  /* as suas fotos abrem do aparelho; as dos outros vêm do servidor (só as que já foram enviadas) */
  const midia = (post.midia ?? []).filter((m) => meu || m.url);
  const idLocal = String(post.id);

  const alternarCheers = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    const dar = !curtiu;
    if (dar) {
      setDisparo((d) => d + 1);
      pop.setValue(0.88);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 220, useNativeDriver: Platform.OS !== 'web' }).start();
    }
    setCurtiu(dar); setCheers((n) => Math.max(0, n + (dar ? 1 : -1)));
    try {
      const novo = await (dar ? darCheers(post.id) : tirarCheers(post.id));
      setCurtiu(novo.curtiu); setCheers(novo.cheers);
      void atualizarSocial();
    } catch (e) {
      setCurtiu(!dar); setCheers((n) => Math.max(0, n + (dar ? -1 : 1)));
      avisar(e instanceof Error ? e.message : 'Não foi possível dar cheers agora.');
    } finally {
      ocupado.current = false;
    }
  };

  const compartilhar = async () => {
    try {
      await Share.share({ message: `${meu ? 'Eu' : post.autor.nome} no RONDO: ${post.texto}` });
    } catch {
      avisar('Compartilhar não está disponível neste aparelho.');
    }
  };

  const apagar = async () => {
    try {
      await apagarPost(post.id);
    } catch (e) {
      setApagando(false);
      avisar(e instanceof Error ? e.message : 'Não foi possível apagar agora.');
      return;
    }
    if (midia?.length) removerMidia(midia.map((m) => m.id));
    commit((e) => { const d = e.perfilSocial.destaques; const i = d.indexOf(idLocal); if (i >= 0) d.splice(i, 1); });
    setApagando(false);
    aoApagar?.(post.id);
    void atualizarSocial(true);
    avisar('Publicação apagada.');
  };

  const deOutro = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <BotaoSeguir pessoa={post.autor} />
      <Pressable accessibilityRole="button" accessibilityLabel="Denunciar ou bloquear" onPress={() => setDenunciando(true)} hitSlop={8} style={st.botaoIcone}>
        <Icone nome="pontos" tamanho={18} cor={cores.texto2} />
      </Pressable>
    </View>
  );
  const alvo: AlvoDenuncia | null = denunciando ? { tipo: 'post', id: post.id, pessoa: post.autor } : null;
  const menuDenunciar = (
    <MenuDenunciar
      alvo={alvo} aoFechar={() => setDenunciando(false)}
      aoEsconder={({ bloqueou }) => { if (bloqueou && aoBloquear) aoBloquear(post.autor.id); else aoApagar?.(post.id); }}
    />
  );

  const mascoteAutor = meu ? estado.usuario?.mascote ?? null : post.autor.mascote ?? null;
  const acoes = (
    <View style={st.acoes}>
      <View style={{ zIndex: 2 }}>
        <PuloCheers disparo={disparo} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: curtiu }}
          accessibilityLabel={curtiu ? 'Tirar o seu cheers' : 'Dar cheers'}
          onPress={alternarCheers}
          style={[st.acao, curtiu && st.cheersDado]}
        >
          <Animated.View style={{ transform: [{ scale: pop }] }}>
            <Icone nome="cheers" tamanho={22} cor={curtiu ? cores.destaque : cores.texto} />
          </Animated.View>
          <T tam={13} peso={curtiu ? '500' : '300'} cor={curtiu ? cores.destaque : cores.texto}>Cheers {cheers}</T>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Comentários: ${nComentarios}`} onPress={() => setComentando(true)} style={st.acao}>
        <Icone nome="comentario" tamanho={19} cor={cores.texto2} />
        <T tam={13} cor={cores.texto2}>{nComentarios}</T>
      </Pressable>
      <View style={{ flex: 1 }} />
      {/* o mascote de quem publicou, sentado no canto da publicação (desde 2026-11-19) */}
      {mascoteAutor ? <Mascote chave={mascoteAutor} tamanho={40} style={{ marginRight: 2, marginBottom: 2 }} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Compartilhar" onPress={compartilhar} style={st.acao}>
        <Icone nome="compartilhar" tamanho={19} cor={cores.texto2} />
      </Pressable>
    </View>
  );
  const folhas = (
    <>
        <Comentarios aberto={comentando} aoFechar={() => setComentando(false)} postId={post.id} aoMudarTotal={setNComentarios} />
        {menuDenunciar}

        <Folha aberta={apagando} aoFechar={() => setApagando(false)} titulo="Sua publicação">
          <Botao
            tipo="fantasma"
            icone="ok"
            titulo={estado.perfilSocial.destaques.includes(idLocal) ? 'Tirar dos destaques do perfil' : 'Destacar no perfil'}
            aoPressionar={() => {
              const ja = estado.perfilSocial.destaques.includes(idLocal);
              if (!ja && estado.perfilSocial.destaques.length >= limites.destaques) { setApagando(false); avisar(`Você já tem ${limites.destaques} destaques. Tire um antes ou suba de nível para ganhar mais.`); return; }
              commit((e) => { const d = e.perfilSocial.destaques; const i = d.indexOf(idLocal); if (i >= 0) d.splice(i, 1); else d.push(idLocal); });
              setApagando(false);
              avisar(ja ? 'Removida dos destaques.' : 'Destacada no seu perfil.');
            }}
            style={{ marginBottom: 16 }}
          />
          <T tam={14} cor={cores.texto2} style={{ lineHeight: 21 }}>Apagar remove a publicação do feed, com os comentários e os cheers, e as fotos e vídeos do aparelho. Isso não dá para desfazer.</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Botao tipo="discreto" titulo="Cancelar" aoPressionar={() => setApagando(false)} style={{ flex: 1 }} />
            <Botao tipo="perigo" icone="lixo" titulo="Apagar" aoPressionar={apagar} style={{ flex: 1 }} />
          </View>
        </Folha>
    </>
  );

  /* o feed (pedido do dono, 2026-12-21, com referência): o rostinho e o nome por cima da foto, com o rostinho encostando nela;
     a foto de cantos redondos com o recorte embaixo à direita, onde ficam o cheers e o compartilhar; embaixo, os cheers, a
     legenda com o nome na frente e os comentários. Sem foto, o mesmo formato pintado, com o texto dentro. */
  if (aurora) {
    const nomeMostrado = meu ? estado.usuario?.nome ?? post.autor.nome : post.autor.nome;
    const botoesRecorte = (
      <>
        <View style={{ zIndex: 2 }}>
          <PuloCheers disparo={disparo} />
          <Pressable accessibilityRole="button" accessibilityState={{ selected: curtiu }} accessibilityLabel={curtiu ? 'Tirar o seu cheers' : 'Dar cheers'} onPress={alternarCheers} hitSlop={4} style={st.botaoRecorte}>
            <Animated.View style={{ transform: [{ scale: pop }] }}>
              <Icone nome="cheers" tamanho={24} cor={curtiu ? cores.destaque : cores.texto} espessura={curtiu ? 2 : 1.7} />
            </Animated.View>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Compartilhar" onPress={compartilhar} hitSlop={4} style={st.botaoRecorte}>
          <Icone nome="enviar" tamanho={22} cor={cores.texto2} />
        </Pressable>
      </>
    );
    return (
      <View style={st.aurora}>
        <View style={st.auroraTopo}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${meu ? 'você' : post.autor.nome}`} disabled={!aoAbrirPerfil} onPress={() => aoAbrirPerfil?.(post.autor)} style={st.auroraAutor}>
            <View style={st.auroraRosto}><Avatar nome={post.autor.nome} voce={meu} tamanho={42} foto={post.autor.foto ?? undefined} /></View>
            <View style={{ flexShrink: 1, paddingBottom: 16 }}>
              <View style={st.linhaTweet}>
                <T tam={15} peso="500" linhas={1} style={{ flexShrink: 1 }}>{nomeMostrado}</T>
                {post.autor.verificado ? <Icone nome="verificado" tamanho={15} cor={cores.destaque2} /> : null}
                <T tam={12.5} cor={cores.texto3} style={{ flexShrink: 0 }}>· {quando(post.quando)}</T>
              </View>
              {nomeGrupo ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o clube ${nomeGrupo}`} onPress={aoAbrirGrupo} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
                  <T tam={12} peso="500" cor={cores.destaque2}>{nomeGrupo}</T>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
          <View style={{ paddingBottom: 16, flexDirection: 'row', alignItems: 'center' }}>
            {meu ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Mais opções da publicação" onPress={() => setApagando(true)} hitSlop={8} style={st.botaoIcone}>
                <Icone nome="pontos" tamanho={20} cor={cores.texto2} />
              </Pressable>
            ) : (
              /* quem você já segue não precisa do botão: sobra lugar para o nome */
              <>
                {post.autor.seguindo ? null : <BotaoSeguir pessoa={post.autor} />}
                <Pressable accessibilityRole="button" accessibilityLabel="Denunciar ou bloquear" onPress={() => setDenunciando(true)} hitSlop={8} style={st.botaoIcone}>
                  <Icone nome="pontos" tamanho={18} cor={cores.texto2} />
                </Pressable>
              </>
            )}
          </View>
        </View>

        {midia.length ? (
          <FotoRecortada midia={midia[0]} total={midia.length} aoAbrir={() => aoAbrirMidia(midia, 0)} acoes={botoesRecorte} />
        ) : (
          <FotoRecortada proporcao={post.texto.length > 120 ? 1.15 : 1.6} acoes={botoesRecorte}>
            <T tam={post.texto.length > 120 ? 17 : 21} peso="400" style={{ lineHeight: post.texto.length > 120 ? 24 : 29, letterSpacing: -0.3 }} linhas={8}>{post.texto}</T>
            {post.destaque ? <T tam={16} peso="500" cor={cores.destaque2} style={{ marginTop: 8 }}>{post.destaque}</T> : null}
          </FotoRecortada>
        )}

        <View style={st.auroraBaixo}>
          {cheers > 0 ? (
            <T tam={14} cor={cores.texto2}>
              <T tam={14} peso="500">{cheers === 1 ? '1 cheers' : `${cheers} cheers`}</T>{curtiu ? (cheers === 1 ? ', o seu' : ', com o seu') : ''}
            </T>
          ) : null}
          {midia.length && post.texto ? (
            <T tam={15} style={{ lineHeight: 21, marginTop: cheers > 0 ? 3 : 0 }}>{post.texto}</T>
          ) : null}
          {midia.length && post.destaque ? <T tam={16} peso="500" cor={cores.destaque2} style={{ marginTop: 4 }}>{post.destaque}</T> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={nComentarios ? `Ver os comentários: ${nComentarios}` : 'Comentar'} onPress={() => setComentando(true)} hitSlop={6} style={{ alignSelf: 'flex-start', marginTop: 6 }}>
            <T tam={13.5} cor={cores.texto3}>{nComentarios ? (nComentarios === 1 ? 'Ver o comentário' : `Ver os ${nComentarios} comentários`) : 'Comentar'}</T>
          </Pressable>
        </View>
        {folhas}
      </View>
    );
  }

  /* no estilo do Instagram web: cabeçalho com foto redonda, a mídia em largura total, as ações e a legenda */
  if (insta) {
    const nomeMostrado = meu ? estado.usuario?.nome ?? post.autor.nome : post.autor.nome;
    return (
      <View style={st.insta}>
        <View style={st.instaTopo}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${meu ? 'você' : post.autor.nome}`} disabled={!aoAbrirPerfil} onPress={() => aoAbrirPerfil?.(post.autor)} style={st.instaAutor}>
            <Avatar nome={post.autor.nome} voce={meu} tamanho={38} foto={post.autor.foto ?? undefined} />
            <View style={{ flexShrink: 1 }}>
              <View style={st.linhaTweet}>
                <T tam={14} peso="500" linhas={1} style={{ flexShrink: 1 }}>{nomeMostrado}</T>
                <T tam={13} cor={cores.texto3}>· {quando(post.quando)}</T>
              </View>
              {nomeGrupo ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o clube ${nomeGrupo}`} onPress={aoAbrirGrupo} hitSlop={6}>
                  <T tam={12} peso="500" cor={cores.destaque2}>{nomeGrupo}</T>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
          {meu ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Mais opções da publicação" onPress={() => setApagando(true)} hitSlop={8} style={st.botaoIcone}>
              <Icone nome="pontos" tamanho={20} cor={cores.texto2} />
            </Pressable>
          ) : deOutro}
        </View>

        {midia.length ? (
          <View style={st.instaMidia}>
            <MidiaGrade itens={midia} aoAbrir={(i) => aoAbrirMidia(midia, i)} />
          </View>
        ) : null}

        {acoes}

        {post.texto ? (
          <T tam={14.5} style={{ lineHeight: 21 }}>
            <T tam={14.5} peso="500">{nomeMostrado} </T>
            {post.texto}
          </T>
        ) : null}
        {post.destaque ? (
          <View style={st.destaque}>
            <T tam={18} peso="300" cor={cores.destaque2}>{post.destaque}</T>
          </View>
        ) : null}
        {nComentarios > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setComentando(true)} style={{ marginTop: 6 }}>
            <T tam={13.5} cor={cores.texto3}>Ver {nComentarios === 1 ? 'o comentário' : `os ${nComentarios} comentários`}</T>
          </Pressable>
        ) : null}
        {folhas}
      </View>
    );
  }

  /* sem cartão, contínuo: foto do autor à esquerda; à direita o nome, a hora, o texto, a mídia de cantos redondos e as ações.
     Só uma linha fina separa uma publicação da outra. */
  if (timeline) {
    const nomeMostrado = meu ? estado.usuario?.nome ?? post.autor.nome : post.autor.nome;
    return (
      <View style={[st.tweet, sangrar && st.tweetSangra]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${meu ? 'você' : post.autor.nome}`} disabled={!aoAbrirPerfil} onPress={() => aoAbrirPerfil?.(post.autor)}>
          <Avatar nome={post.autor.nome} voce={meu} tamanho={42} foto={post.autor.foto ?? undefined} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={st.linhaTweet}>
            <T tam={14.5} peso="500" linhas={1} style={{ flexShrink: 1 }}>{nomeMostrado}</T>
            {post.autor.verificado ? <Icone nome="verificado" tamanho={15} cor={cores.destaque2} /> : null}
            <T tam={13} cor={cores.texto3} style={{ flexShrink: 0 }}>· {quando(post.quando)}</T>
            <View style={{ marginLeft: 'auto' }}>
              {meu ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Mais opções da publicação" onPress={() => setApagando(true)} hitSlop={8}>
                  <Icone nome="pontos" tamanho={18} cor={cores.texto2} />
                </Pressable>
              ) : deOutro}
            </View>
          </View>
          {nomeGrupo ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o clube ${nomeGrupo}`} onPress={aoAbrirGrupo} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
              <T tam={12} peso="500" cor={cores.destaque2}>{nomeGrupo}</T>
            </Pressable>
          ) : null}
          {post.texto ? <T tam={15} style={{ marginTop: 3, lineHeight: 21 }}>{post.texto}</T> : null}
          {post.destaque ? <T tam={17} peso="400" style={{ marginTop: 6 }}>{post.destaque}</T> : null}
          {midia?.length ? (
            <View style={st.tweetMidia}>
              <MidiaGrade itens={midia} aoAbrir={(i) => aoAbrirMidia(midia, i)} />
            </View>
          ) : null}
          {acoes}
          {folhas}
        </View>
      </View>
    );
  }

  return (
    <Cartao>
      <View style={st.cabeca}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${meu ? 'você' : post.autor.nome}`} disabled={!aoAbrirPerfil} onPress={() => aoAbrirPerfil?.(post.autor)} hitSlop={6}>
          <Avatar nome={post.autor.nome} voce={meu} foto={post.autor.foto ?? undefined} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${meu ? 'você' : post.autor.nome}`} disabled={!aoAbrirPerfil} onPress={() => aoAbrirPerfil?.(post.autor)} style={{ alignSelf: 'flex-start' }}>
            <T tam={14} peso="500">{post.autor.nome}</T>
          </Pressable>
          <View style={st.meta}>
            <T tam={12} cor={cores.texto3}>{quando(post.quando)}</T>
            {nomeGrupo ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Abrir o clube ${nomeGrupo}`} onPress={aoAbrirGrupo} hitSlop={6}>
                <T tam={12} peso="500" cor={cores.destaque2}>· {nomeGrupo}</T>
              </Pressable>
            ) : null}
          </View>
        </View>
        {meu ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Mais opções da publicação" onPress={() => setApagando(true)} hitSlop={8} style={st.botaoIcone}>
            <Icone nome="pontos" tamanho={20} cor={cores.texto2} />
          </Pressable>
        ) : deOutro}
      </View>

      {post.texto ? <T tam={15} style={{ marginTop: 12, lineHeight: 22 }}>{post.texto}</T> : null}
      {post.destaque ? (
        <View style={st.destaque}>
          <T tam={18} peso="300" cor={cores.destaque2}>{post.destaque}</T>
        </View>
      ) : null}
      {midia?.length ? (
        <View style={{ marginTop: 12 }}>
          <MidiaGrade itens={midia} aoAbrir={(i) => aoAbrirMidia(midia, i)} />
        </View>
      ) : null}

      {acoes}

      <Comentarios aberto={comentando} aoFechar={() => setComentando(false)} postId={post.id} aoMudarTotal={setNComentarios} />
      {menuDenunciar}

      <Folha aberta={apagando} aoFechar={() => setApagando(false)} titulo="Sua publicação">
        <Botao
          tipo="fantasma"
          icone="ok"
          titulo={estado.perfilSocial.destaques.includes(idLocal) ? 'Tirar dos destaques do perfil' : 'Destacar no perfil'}
          aoPressionar={() => {
            const ja = estado.perfilSocial.destaques.includes(idLocal);
            if (!ja && estado.perfilSocial.destaques.length >= limites.destaques) { setApagando(false); avisar(`Você já tem ${limites.destaques} destaques. Tire um antes ou suba de nível para ganhar mais.`); return; }
            commit((e) => { const d = e.perfilSocial.destaques; const i = d.indexOf(idLocal); if (i >= 0) d.splice(i, 1); else d.push(idLocal); });
            setApagando(false);
            avisar(ja ? 'Removida dos destaques.' : 'Destacada no seu perfil.');
          }}
          style={{ marginBottom: 16 }}
        />
        <T tam={14} cor={cores.texto2} style={{ lineHeight: 21 }}>Apagar remove a publicação do feed e as fotos e vídeos do aparelho. Isso não dá para desfazer.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Botao tipo="discreto" titulo="Cancelar" aoPressionar={() => setApagando(false)} style={{ flex: 1 }} />
          <Botao tipo="perigo" icone="lixo" titulo="Apagar" aoPressionar={apagar} style={{ flex: 1 }} />
        </View>
      </Folha>
    </Cartao>
  );
}

/* comentários: lista (do servidor, em páginas) e uma linha para escrever */
function Comentarios({ aberto, aoFechar, postId, aoMudarTotal }: { aberto: boolean; aoFechar: () => void; postId: number; aoMudarTotal: (n: number) => void }) {
  const { atualizarSocial } = useLoja();
  const avisar = useAviso();
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const lista = useLista<ComentarioSocial>((cursor) => lerComentarios(postId, cursor), [postId], aberto);
  const itens = lista.itens;
  const [alvo, setAlvo] = useState<AlvoDenuncia | null>(null);   // o comentário de outra pessoa que está sendo denunciado
  const esconder = (bloqueou: boolean) => {
    if (!alvo) return;
    const fica = itens.filter((x) => (bloqueou ? x.autor.id !== alvo.pessoa.id : x.id !== alvo.id));
    lista.mudar(() => fica);
    aoMudarTotal(fica.length);
  };

  const enviar = async () => {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    try {
      const novo = await comentar(postId, t);
      lista.mudar((l) => [...l, novo]);
      aoMudarTotal(itens.length + 1);
      setTexto('');
      void atualizarSocial();
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível comentar agora.');
    } finally {
      setEnviando(false);
    }
  };

  const apagarC = async (c: ComentarioSocial) => {
    try {
      await apagarComentario(c.id);
      lista.mudar((l) => l.filter((x) => x.id !== c.id));
      aoMudarTotal(Math.max(0, itens.length - 1));
      void atualizarSocial();
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível apagar agora.');
    }
  };

  return (
    <Folha aberta={aberto} aoFechar={aoFechar} titulo={itens.length ? `Comentários (${itens.length}${lista.temMais ? '+' : ''})` : 'Comentários'}>
      {itens.length === 0 ? (
        <T tam={14} cor={cores.texto2} style={{ lineHeight: 21, marginBottom: 14 }}>{lista.erro ? lista.erro : lista.carregando ? 'Carregando...' : 'Ainda sem comentários. Seja a primeira pessoa a responder.'}</T>
      ) : (
        <View style={{ gap: 14, marginBottom: 16 }}>
          {itens.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', gap: 10 }}>
              <Avatar nome={c.autor.nome} voce={c.meu} tamanho={32} foto={c.autor.foto ?? undefined} />
              <View style={{ flex: 1 }}>
                <View style={st.meta}>
                  <T tam={13.5} peso="500">{c.autor.nome}</T>
                  <T tam={12} cor={cores.texto3}>{quando(c.quando)}</T>
                  {c.meu ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Apagar o seu comentário" onPress={() => apagarC(c)} hitSlop={8} style={{ marginLeft: 'auto' }}>
                      <Icone nome="lixo" tamanho={15} cor={cores.texto3} />
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Denunciar ou bloquear: comentário de ${c.autor.nome}`} onPress={() => setAlvo({ tipo: 'comentario', id: c.id, pessoa: c.autor })} hitSlop={8} style={{ marginLeft: 'auto' }}>
                      <Icone nome="pontos" tamanho={15} cor={cores.texto3} />
                    </Pressable>
                  )}
                </View>
                <T tam={14.5} style={{ marginTop: 2, lineHeight: 21 }}>{c.texto}</T>
              </View>
            </View>
          ))}
          {lista.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais comentários" aoPressionar={lista.maisItens} carregando={lista.carregando} /> : null}
        </View>
      )}
      <View style={st.linhaComentario}>
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Escreva um comentário"
          placeholderTextColor={cores.placeholder}
          selectionColor={cores.destaque}
          accessibilityLabel="Escrever comentário"
          maxLength={280}
          returnKeyType="send"
          onSubmitEditing={enviar}
          style={st.campoComentario}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Enviar comentário" disabled={!texto.trim() || enviando} onPress={enviar} style={[st.enviar, { opacity: texto.trim() && !enviando ? 1 : 0.4 }]}>
          <Icone nome="enviar" tamanho={20} cor="#ffffff" />
        </Pressable>
      </View>
      <MenuDenunciar alvo={alvo} aoFechar={() => setAlvo(null)} aoEsconder={({ bloqueou }) => esconder(bloqueou)} />
    </Folha>
  );
}

const st = estilos(() => StyleSheet.create({
  cabeca: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  botaoIcone: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  destaque: { marginTop: 12, backgroundColor: cores.fundo2, borderRadius: 12, padding: 12 },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginHorizontal: -6 },
  acao: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
  pulo: { position: 'absolute', left: 8, bottom: 34, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, backgroundColor: cores.destaqueForte },
  aurora: { marginBottom: 30 },
  auroraTopo: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, marginBottom: -14, paddingLeft: 16, zIndex: 2 },
  auroraAutor: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, flexShrink: 1 },
  auroraRosto: { borderRadius: 25, borderWidth: 3, borderColor: cores.fundo, backgroundColor: cores.fundo },
  auroraBaixo: { paddingHorizontal: 4, paddingTop: 10 },
  botaoRecorte: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  insta: { paddingBottom: 18, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: cores.linha, gap: 6 },
  instaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  instaAutor: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  instaMidia: { marginTop: 6, borderRadius: 14, overflow: 'hidden' },
  tweet: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: cores.linha },
  tweetSangra: { paddingHorizontal: 20 },
  tweetMidia: { marginTop: 10, borderRadius: 14, overflow: 'hidden' },
  linhaTweet: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cheersDado: { backgroundColor: `rgba(${cores.tom},0.14)`, borderRadius: 22, paddingHorizontal: 14 },
  linhaComentario: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campoComentario: { flex: 1, height: 46, paddingHorizontal: 16, borderRadius: 23, borderWidth: 1, borderColor: cores.linha2, backgroundColor: 'rgba(255,255,255,0.045)', color: cores.texto, fontSize: 15, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  enviar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueForte },
}));
