/* Página de um clube: capa, quem está, meta, ações (entrar, sair, convidar, publicar, apagar) e as publicações do clube.
   Desde 2026-12-21 (pedido do dono): capa alta com botões e pílulas de vidro, cartão dos membros e painel com quadrinhos.
   O clube, os membros e as publicações vêm do servidor; clube privado só abre para quem está nele. */
import React, { useCallback, useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { apagarClube, entrarNoClube, lerClube, lerFeed, lerMembros, sairDoClube } from '../../api/social';
import type { Clube, Pessoa } from '../../api/social';
import { Folha, useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { fmt } from '../../lib/datas';
import { categoria } from '../../lib/grupos';
import { cores, estilos } from '../../tema';
import type { Midia } from '../../tipos';
import { SITE } from '../Login';
import { Avatar } from './Avatar';
import { ConfirmarSaida } from './ConfirmarSaida';
import { Capa } from './Capa';
import { CartaoPost } from './CartaoPost';

type Props = {
  id: number;
  aoVoltar: () => void;
  aoCompor: (grupo: number) => void;
  aoAbrirMidia: (itens: Midia[], indice: number) => void;
  aoAbrirPerfil?: (autor: Pessoa) => void;
};

export function GrupoTela({ id, aoVoltar, aoCompor, aoAbrirMidia, aoAbrirPerfil }: Props) {
  const { atualizarSocial, versaoSocial } = useLoja();
  const avisar = useAviso();
  const [apagando, setApagando] = useState(false);
  const [saindo, setSaindo] = useState(false);   // confirmação de saída aberta
  const [g, setG] = useState<Clube | null>(null);
  const [membros, setMembros] = useState<Pessoa[]>([]);

  const carregar = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([lerClube(id), lerMembros(id)]);
      setG(c); setMembros(m.itens);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Este clube não está disponível.');
      aoVoltar();
    }
  }, [id, avisar, aoVoltar]);
  useEffect(() => { void carregar(); }, [carregar, versaoSocial]);

  const lista = useLista((cursor) => lerFeed({ clubeId: id, antes: cursor }), [id]);
  if (!g) return <T tam={14} cor={cores.texto2} centro style={{ marginTop: 40 }}>Carregando o clube...</T>;

  const posts = lista.itens;
  const total = g.membros;

  const entrar = async () => {
    try { await entrarNoClube(id); void atualizarSocial(true); avisar(`Você entrou em ${g.nome}.`); } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.'); }
  };
  const sair = async () => {
    try { await sairDoClube(id); void atualizarSocial(true); avisar(`Você saiu de ${g.nome}.`); } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível sair agora.'); }
  };

  const convidar = async () => {
    const mensagem = g.privado && g.codigo
      ? `Entre no meu clube "${g.nome}" no RONDO. Código de convite: ${g.codigo}`
      : `Venha para o clube "${g.nome}" no RONDO: ${SITE}`;
    try {
      await Share.share({ message: mensagem });
    } catch {
      avisar('Compartilhar não está disponível neste aparelho.');
    }
  };

  const apagar = async () => {
    try {
      await apagarClube(id);
    } catch (e) {
      setApagando(false);
      avisar(e instanceof Error ? e.message : 'Não foi possível apagar agora.');
      return;
    }
    setApagando(false);
    void atualizarSocial(true);
    avisar('Clube apagado.');
    aoVoltar();
  };

  const mostrados = membros.slice(0, 4);
  const resto = Math.max(0, total - mostrados.length);
  const cat = categoria(g.categoria);

  return (
    <View style={{ marginTop: 4 }}>
      {/* a capa alta (desde 2026-12-21, pedido do dono, a partir de uma referência de app de reservas): a foto do clube ocupa
          o alto da tela, com os botões redondos de vidro em cima, o nome grande, a etiqueta da categoria e, embaixo, as pílulas
          de vidro (privacidade, membros, compartilhar) */}
      <Capa cor={g.cor} cat={g.categoria} foto={g.foto} altura={400} raio={30}>
        <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} locations={[0, 0.34, 0.6, 1]} style={StyleSheet.absoluteFill} />
        <View style={st.barra}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar para os clubes" onPress={aoVoltar} style={({ pressed }) => [st.vidroRedondo, pressed && st.vidroApertado]}>
            <Icone nome="voltar" tamanho={20} cor="#ffffff" />
          </Pressable>
          {g.meu ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Convidar para o clube" onPress={convidar} style={({ pressed }) => [st.vidroRedondo, pressed && st.vidroApertado]}>
              <Icone nome="convidar" tamanho={19} cor="#ffffff" />
            </Pressable>
          ) : null}
        </View>

        <View style={st.titulo}>
          <T tam={34} peso="300" cor="#ffffff" linhas={3} style={{ lineHeight: 38, letterSpacing: -0.8 }}>{g.nome}</T>
          <View style={st.etiqueta}>
            <Icone nome={cat.icone} tamanho={13} cor="#ffffff" />
            <T tam={12.5} peso="400" cor="#ffffff">{cat.nome}</T>
          </View>
        </View>

        <View style={st.pilulas}>
          <View style={st.vidroPilula}>
            <Icone nome={g.privado ? 'cadeado' : 'grupo'} tamanho={14} cor="#ffffff" />
            <T tam={12.5} peso="400" cor="#ffffff">{g.privado ? 'Privado' : 'Público'}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Compartilhar o clube" onPress={convidar} style={({ pressed }) => [st.vidroPilula, pressed && st.vidroApertado]}>
            <Icone nome="compartilhar" tamanho={14} cor="#ffffff" />
            <T tam={12.5} peso="400" cor="#ffffff">Compartilhar</T>
          </Pressable>
        </View>
      </Capa>

      {/* quem está no clube: os rostos juntinhos e a contagem */}
      <View style={st.membros}>
        <View style={st.grade}>
          {mostrados.map((m, i) => (
            <View key={m.id} style={[st.rosto, i % 2 === 1 && { marginLeft: -8 }, i >= 2 && { marginTop: -8 }]}>
              <Avatar nome={m.nome} voce={m.voce} tamanho={34} foto={m.foto ?? undefined} />
            </View>
          ))}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T tam={15} peso="400">{fmt(total)} {total === 1 ? 'membro' : 'membros'}</T>
          <T tam={12.5} cor={cores.texto3} style={{ marginTop: 2 }}>
            {g.meu ? 'Você faz parte deste clube' : resto > 0 ? `+${fmt(resto)} ${resto === 1 ? 'pessoa' : 'pessoas'} treinando junto` : 'Treinando junto'}
          </T>
        </View>
      </View>

      {/* o painel: sobre o clube, os quadrinhos de informação e, embaixo, a ação principal */}
      <View style={st.painel}>
        <View style={st.painelTopo}>
          <Icone nome="grupo" tamanho={18} cor={cores.texto} />
          <T tam={16} peso="400" style={{ flex: 1 }}>Sobre o clube</T>
        </View>
        {g.descricao ? <T tam={14.5} peso="300" cor={cores.texto2} style={{ marginTop: 10, lineHeight: 21 }}>{g.descricao}</T> : null}

        <View style={st.quadros}>
          <View style={st.quadro}>
            <T tam={11.5} cor={cores.texto3}>Categoria</T>
            <T tam={19} peso="300" linhas={1}>{cat.nome}</T>
          </View>
          <View style={st.quadro}>
            <T tam={11.5} cor={cores.texto3}>Membros</T>
            <T tam={19} peso="300">{fmt(total)}</T>
          </View>
          {g.meta ? (
            <View style={[st.quadro, st.quadroInteiro]}>
              <T tam={11.5} cor={cores.texto3}>Objetivo do clube</T>
              <T tam={17} peso="300" style={{ lineHeight: 23 }}>{g.meta}</T>
            </View>
          ) : null}
          {g.proprio && g.privado && g.codigo ? (
            <View style={[st.quadro, st.quadroInteiro]}>
              <T tam={11.5} cor={cores.texto3}>Código de convite</T>
              <T tam={26} peso="200" mono style={{ letterSpacing: 4 }}>{g.codigo}</T>
              <T tam={12} cor={cores.texto3} style={{ lineHeight: 17 }}>Compartilhe com quem você quer neste clube.</T>
            </View>
          ) : null}
        </View>

        <View style={st.rodape}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T tam={11} peso="400" cor={cores.texto3} style={{ letterSpacing: 1 }}>{g.meu ? 'VOCÊ ESTÁ NO CLUBE' : 'ENTRADA'}</T>
            <T tam={20} peso="300" style={{ marginTop: 2 }}>{g.meu ? 'Membro' : g.privado ? 'Com convite' : 'Grátis'}</T>
          </View>
          {g.meu ? (
            <Botao icone="imagem" titulo="Publicar" aoPressionar={() => aoCompor(id)} />
          ) : (
            <Botao icone="mais" titulo="Entrar no clube" aoPressionar={entrar} />
          )}
        </View>
        <T tam={11.5} cor={cores.texto3} centro style={{ marginTop: 12, lineHeight: 16 }}>
          {g.meu ? 'O que você publica aqui aparece para todos os membros do clube.' : 'Ao entrar, você vê e publica treinos, refeições e fotos com os membros do clube.'}
        </T>

        {g.meu ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Botao pequeno tipo="fantasma" icone="convidar" titulo="Convidar" aoPressionar={convidar} style={{ flex: 1 }} />
            {g.proprio ? (
              <Botao pequeno tipo="perigo" icone="lixo" titulo="Apagar clube" aoPressionar={() => setApagando(true)} style={{ flex: 1 }} />
            ) : (
              <Botao pequeno tipo="discreto" titulo="Sair do clube" aoPressionar={() => setSaindo(true)} style={{ flex: 1 }} />
            )}
          </View>
        ) : null}
      </View>

      <T tam={20} peso="300" style={{ marginTop: 28, marginBottom: 12, letterSpacing: -0.4 }}>Publicações</T>
      {posts.length ? (
        <View>
          <View style={{ marginHorizontal: -20, borderTopWidth: 1, borderTopColor: cores.linha }}>
            {posts.map((p) => <CartaoPost key={p.id} timeline sangrar post={p} aoAbrirMidia={aoAbrirMidia} aoAbrirPerfil={aoAbrirPerfil} aoApagar={(pid) => lista.mudar((l) => l.filter((x) => x.id !== pid))} aoBloquear={(aid) => lista.mudar((l) => l.filter((x) => x.autor.id !== aid))} />)}
          </View>
          {lista.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais publicações" aoPressionar={lista.maisItens} carregando={lista.carregando} style={{ marginTop: 14 }} /> : null}
        </View>
      ) : (
        <Cartao>
          <T tam={15} peso="300">{lista.erro ? lista.erro : lista.carregando ? 'Carregando...' : 'Ainda sem publicações.'}</T>
          {!lista.erro && !lista.carregando ? (
            <T tam={13} cor={cores.texto2} style={{ marginTop: 6, lineHeight: 19 }}>
              {g.meu ? 'Seja a primeira pessoa a compartilhar um treino, uma refeição ou uma foto.' : 'Entre no clube para começar a publicar.'}
            </T>
          ) : null}
        </Cartao>
      )}

      <ConfirmarSaida aberto={saindo} nome={g.nome} aoFechar={() => setSaindo(false)} aoConfirmar={() => { setSaindo(false); void sair(); }} />
      <Folha aberta={apagando} aoFechar={() => setApagando(false)} titulo="Apagar clube?">
        <T tam={14} cor={cores.texto2} style={{ lineHeight: 21 }}>O clube e as publicações dele somem para todos os membros. Isso não dá para desfazer.</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Botao tipo="discreto" titulo="Cancelar" aoPressionar={() => setApagando(false)} style={{ flex: 1 }} />
          <Botao tipo="perigo" icone="lixo" titulo="Apagar" aoPressionar={apagar} style={{ flex: 1 }} />
        </View>
      </Folha>
    </View>
  );
}

/* o vidro claro sobre a foto (no navegador, com desfoque do que está atrás) */
const VIDRO = { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', ...({ backdropFilter: 'blur(14px)' } as object) };

const st = estilos(() => StyleSheet.create({
  barra: { position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
  vidroRedondo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', ...VIDRO },
  vidroApertado: { backgroundColor: 'rgba(255,255,255,0.28)' },
  titulo: { position: 'absolute', left: 20, right: 20, top: 78, gap: 12, alignItems: 'flex-start' },
  etiqueta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: cores.acao },
  pilulas: { position: 'absolute', left: 16, right: 16, bottom: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vidroPilula: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, ...VIDRO },
  membros: {
    flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, padding: 12, paddingRight: 16, borderRadius: 26,
    backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha,
  },
  grade: { width: 70, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center' },   // dois rostos por linha (38 + 38 - 8)
  rosto: { borderRadius: 19, borderWidth: 2, borderColor: cores.fundo },
  painel: { marginTop: 12, padding: 18, borderRadius: 30, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
  painelTopo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quadros: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  quadro: {
    flexGrow: 1, flexBasis: '40%', minHeight: 92, justifyContent: 'space-between', gap: 8, padding: 14, borderRadius: 20,
    backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha,
  },
  quadroInteiro: { flexBasis: '100%', minHeight: 0 },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: cores.linha },
}));
