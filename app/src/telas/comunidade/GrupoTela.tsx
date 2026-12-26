/* Página de um clube: capa, quem está, meta, ações (entrar, sair, convidar, publicar, apagar) e as publicações do clube.
   Desde 2026-12-21 (pedido do dono): capa alta com botões e pílulas de vidro, cartão dos membros e painel com quadrinhos.
   Desde 2026-12-26 a capa e os membros são os mesmos da aba Clubes (HeroClube.tsx), de ponta a ponta no alto da tela.
   O clube, os membros e as publicações vêm do servidor; clube privado só abre para quem está nele. */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { apagarClube, entrarNoClube, lerClube, lerFeed, lerMembros, sairDoClube } from '../../api/social';
import type { Clube, Pessoa } from '../../api/social';
import { BotaoLargo } from '../../componentes/BotaoLargo';
import { useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Confirmacao } from '../../componentes/Confirmacao';
import { BotaoTopo, TopoAba } from '../../componentes/TopoAba';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { fmt } from '../../lib/datas';
import { categoria } from '../../lib/grupos';
import { cores, estilos } from '../../tema';
import type { Midia } from '../../tipos';
import { ConfirmarSaida } from './ConfirmarSaida';
import { CartaoPost } from './CartaoPost';
import { convidarParaClube } from './convite';
import { HeroClube, LinhaMembros, PilulaAcao } from './HeroClube';
import { MembrosClube } from './MembrosClube';

type Props = {
  id: number;
  aoVoltar: () => void;
  aoCompor: (grupo: number) => void;
  aoAbrirMidia: (itens: Midia[], indice: number) => void;
  aoAbrirPerfil?: (autor: Pessoa) => void;
  aoPerfil: () => void;   // a sua foto, no canto do alto
};

export function GrupoTela({ id, aoVoltar, aoCompor, aoAbrirMidia, aoAbrirPerfil, aoPerfil }: Props) {
  const { atualizarSocial, versaoSocial } = useLoja();
  const avisar = useAviso();
  const [apagando, setApagando] = useState(false);
  const [saindo, setSaindo] = useState(false);   // confirmação de saída aberta
  const [vendoMembros, setVendoMembros] = useState(false);
  const [entrando, setEntrando] = useState(false);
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
  if (!g) {
    return (
      <View>
        <TopoAba aoPerfil={aoPerfil}><BotaoTopo icone="voltar" rotulo="Voltar para os clubes" aoPressionar={() => aoVoltar()} /></TopoAba>
        <T tam={14} cor={cores.texto2} centro style={{ marginTop: 40 }}>Carregando o clube...</T>
      </View>
    );
  }

  const posts = lista.itens;
  const total = g.membros;

  const entrar = async () => {
    setEntrando(true);
    try { await entrarNoClube(id); void atualizarSocial(true); avisar(`Você entrou em ${g.nome}.`); } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.'); }
    setEntrando(false);
  };
  const sair = async () => {
    try { await sairDoClube(id); void atualizarSocial(true); avisar(`Você saiu de ${g.nome}.`); } catch (e) { avisar(e instanceof Error ? e.message : 'Não foi possível sair agora.'); }
  };

  const convidar = () => { void convidarParaClube(g, avisar); };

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

  const resto = Math.max(0, total - Math.min(4, membros.length));
  const cat = categoria(g.categoria);

  return (
    <View>
      {/* a capa alta: os botões de vidro e a sua foto em cima, o nome grande, a etiqueta da categoria e as pílulas de vidro */}
      <HeroClube
        foto={g.foto} cor={g.cor} titulo={g.nome} etiqueta={{ icone: cat.icone, texto: cat.nome }}
        topo={<TopoAba sobreFoto aoPerfil={aoPerfil}><BotaoTopo sobreFoto icone="voltar" rotulo="Voltar para os clubes" aoPressionar={() => aoVoltar()} /></TopoAba>}
        pilulas={[{ icone: g.privado ? 'cadeado' : 'grupo', texto: g.privado ? 'Clube privado' : 'Clube público' }]}
      />

      {/* quem está no clube: os rostos juntinhos, a contagem e as ações */}
      <LinhaMembros
        pessoas={membros} total={total} sub={resto > 0 ? `+${fmt(resto)} ${resto === 1 ? 'pessoa' : 'pessoas'}` : g.proprio ? 'Você é o dono' : g.meu ? 'Você está nele' : 'Treinando junto'}
        acoes={(
          <>
            <PilulaAcao icone="social" titulo="Ver membros" aoPressionar={() => setVendoMembros(true)} />
            <PilulaAcao verde icone="convidar" titulo="Convidar" aoPressionar={convidar} />
          </>
        )}
      />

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
            <T tam={12.5} cor={cores.texto2} linhas={1}>{g.meu ? 'Você está nele' : 'Entrada'}</T>
            <T tam={20} peso="400" linhas={1} style={{ letterSpacing: -0.3 }}>{g.proprio ? 'Seu clube' : g.meu ? 'Membro' : g.privado ? 'Com convite' : 'Grátis'}</T>
          </View>
          {g.meu ? (
            <BotaoLargo icone="imagem" titulo="Publicar" aoPressionar={() => aoCompor(id)} />
          ) : (
            <BotaoLargo titulo="Entrar no clube" carregando={entrando} aoPressionar={() => { void entrar(); }} />
          )}
        </View>
        <T tam={11.5} cor={cores.texto3} centro style={{ marginTop: 12, lineHeight: 16 }}>
          {g.meu ? 'O que você publica aqui aparece para todos os membros do clube.' : 'Ao entrar, você vê e publica treinos, refeições e fotos com os membros do clube.'}
        </T>

        {g.meu ? (
          <View style={{ alignItems: 'center', marginTop: 14 }}>
            {g.proprio ? (
              <Botao pequeno tipo="perigo" icone="lixo" titulo="Apagar clube" aoPressionar={() => setApagando(true)} style={{ alignSelf: 'center' }} />
            ) : (
              <Botao pequeno tipo="discreto" icone="sair" titulo="Sair do clube" aoPressionar={() => setSaindo(true)} style={{ alignSelf: 'center' }} />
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
      <MembrosClube clube={g} aberta={vendoMembros} aoFechar={() => setVendoMembros(false)} aoAbrirPerfil={aoAbrirPerfil} />
      <Confirmacao
        aberta={apagando} aoFechar={() => setApagando(false)} titulo="Apagar clube" pergunta="Apagar o clube para todos?"
        frase="O clube e as publicações dele somem para todos os membros. Isso não dá para desfazer." ficar="Cancelar" confirmar="Apagar" aoConfirmar={apagar}
      />
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  painel: { marginTop: 14, padding: 18, borderRadius: 32, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
  painelTopo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quadros: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  quadro: {
    flexGrow: 1, flexBasis: '40%', minHeight: 92, justifyContent: 'space-between', gap: 8, padding: 14, borderRadius: 20,
    backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha,
  },
  quadroInteiro: { flexBasis: '100%', minHeight: 0 },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: cores.linha },
}));
