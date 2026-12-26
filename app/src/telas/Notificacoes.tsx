/* Notificações: tudo o que chegou para o seu perfil (curtidas, comentários, novos seguidores e níveis), da mais nova para a mais antiga.
   Curtidas, comentários e seguidores vêm do servidor; os níveis são avisos guardados no aparelho. */
import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { lerAvisos, limparAvisos, marcarAvisosLidos, type TreinoPost } from '../api/social';
import { Tela } from '../componentes/Estrutura';
import { Icone, NomeIcone } from '../componentes/Icone';
import { ImagemConcluido } from '../componentes/ImagemConcluido';
import { avisoAntigo } from '../lib/notificacoes';
import { Botao, Cartao, T } from '../componentes/Ui';
import { useLista } from '../estado/lista';
import { useLoja } from '../estado/loja';
import { cores, estilos } from '../tema';
import type { Notificacao } from '../tipos';
import { quando } from './comunidade/util';

const ICONE: Record<Notificacao['tipo'], NomeIcone> = { cheers: 'confete', comentario: 'comentario', seguidor: 'convidar', treino: 'halter', nivel: 'evolucao', medalha: 'evolucao', brownie: 'evolucao', profissional: 'verificado', troca: 'evolucao', troca_ok: 'evolucao' };

type Linha = { chave: string; tipo: Notificacao['tipo']; texto: string; quando: number; nova: boolean; treino?: TreinoPost | null };

/* `aoFechar`: tocar em qualquer lugar volta para a tela de onde a pessoa veio (desde 2026-11-18; antes era um X) */
export function Notificacoes({ aoFechar }: { aoFechar?: () => void }) {
  const { estado, commit, atualizarSocial } = useLoja();
  const servidor = useLista((cursor) => lerAvisos(cursor), []);

  /* quem chegou como "nova" continua destacada nesta visita; ao entrar, tudo vira lido */
  const novasLocais = useRef(new Set(estado.notificacoes.filter((n) => !n.lida).map((n) => n.id))).current;
  const novasServidor = useRef<Set<number> | null>(null);
  if (novasServidor.current === null && !servidor.carregando && servidor.itens.length) novasServidor.current = new Set(servidor.itens.filter((n) => !n.lida).map((n) => n.id));

  useEffect(() => {
    if (estado.notificacoes.some((n) => !n.lida)) commit((e) => { for (const n of e.notificacoes) n.lida = true; });
  }, [estado.notificacoes, commit]);

  useEffect(() => {
    if (!servidor.itens.some((n) => !n.lida)) return;
    marcarAvisosLidos().then(() => atualizarSocial()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servidor.itens]);

  const lista: Linha[] = useMemo(() => {
    const locais: Linha[] = estado.notificacoes.filter((n) => !avisoAntigo(n)).map((n) => ({ chave: `l${n.id}`, tipo: n.tipo, texto: n.texto, quando: n.quando, nova: novasLocais.has(n.id) }));
    const remotas: Linha[] = servidor.itens.filter((n) => !avisoAntigo(n)).map((n) => ({ chave: `s${n.id}`, tipo: n.tipo, texto: n.texto, quando: n.quando, treino: n.treino, nova: !!novasServidor.current?.has(n.id) || !n.lida }));
    return [...locais, ...remotas].sort((a, b) => b.quando - a.quando);
  }, [estado.notificacoes, servidor.itens, novasLocais]);

  const limpar = async () => {
    commit((e) => { e.notificacoes = []; });
    try { await limparAvisos(); servidor.mudar(() => []); void atualizarSocial(); } catch { /* sem rede: os avisos do servidor continuam lá */ }
  };

  return (
    /* tocar em qualquer parte da tela fecha as notificações e volta para a aba de antes (pedido do dono, 2026-11-18); os botões de
       dentro (Limpar) continuam funcionando. O título mora na tela desde 2026-12-26, quando a barra do alto saiu. */
    <Pressable accessible={false} onPress={aoFechar} disabled={!aoFechar} style={{ flex: 1 }} {...({ dataSet: { semSelecao: '1' } } as object)}>
    <Tela>
      <T tam={15} peso="400" centro>Notificações</T>
      <T tam={13} centro cor={cores.texto2} style={{ marginTop: 6 }}>Tudo o que chega para o seu perfil fica guardado aqui. Toque em qualquer lugar para fechar.</T>
      <View style={{ gap: 10, marginTop: 22 }}>
        {lista.length === 0 ? (
          <Cartao>
            <T tam={16}>{servidor.erro ? 'Não foi possível carregar.' : servidor.carregando ? 'Carregando...' : 'Nada por aqui ainda.'}</T>
            <T tam={13.5} style={{ marginTop: 6, lineHeight: 20 }}>{servidor.erro || 'Quando alguém curtir, comentar ou seguir você, e quando você subir de nível, aparece aqui.'}</T>
          </Cartao>
        ) : lista.map((n) => (
            <View key={n.chave} style={[st.item, n.nova && st.nova]}>
              <View style={st.icone}><Icone nome={ICONE[n.tipo]} tamanho={20} cor="#ffffff" /></View>
              <View style={{ flex: 1 }}>
                <T tam={14.5} style={{ lineHeight: 20 }}>{n.texto}</T>
                <T tam={12} cor={cores.placeholder} style={{ marginTop: 3 }}>{quando(n.quando)}</T>
                {n.treino ? <View style={{ marginTop: 10 }}><ImagemConcluido treino={n.treino} largura={216} /></View> : null}
              </View>
              {n.nova ? <View style={st.ponto} /> : null}
            </View>
        ))}
      </View>
      {servidor.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais" aoPressionar={servidor.maisItens} carregando={servidor.carregando} style={{ marginTop: 14 }} /> : null}
      {lista.length > 0 ? <Botao tipo="discreto" titulo="Limpar notificações" aoPressionar={limpar} style={{ marginTop: 20 }} /> : null}
    </Tela>
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao },
  nova: { borderColor: cores.destaqueForte },
  icone: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueForte },
  ponto: { width: 9, height: 9, borderRadius: 5, backgroundColor: cores.destaque },
}));
