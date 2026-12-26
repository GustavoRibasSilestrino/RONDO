/* Divulgar uma publicação (2026-12-26, pedido do dono: um plano pago de divulgação). Três passos em tela inteira: escolher a
   publicação (ou já vir com ela), escolher por quantos dias e pagar ali mesmo. Quem já divulgou vê quantas vezes cada uma apareceu.
   O preço, as regras e o que entra no ar são do servidor (backend/app/servicos/divulgacao.py). */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lerDivulgacao, pagarDivulgacao, verPagamento, type Divulgacao, type EstadoDivulgacao } from '../../api/divulgacao';
import { lerPostsDaPessoa, type PostSocial } from '../../api/social';
import { BotaoLargo } from '../../componentes/BotaoLargo';
import { FundoTela } from '../../componentes/FundoTela';
import { Icone } from '../../componentes/Icone';
import { ImagemConcluido } from '../../componentes/ImagemConcluido';
import { BotaoFechar, Janela } from '../../componentes/Janela';
import { T } from '../../componentes/Ui';
import { fecharDivulgar, useTelaDivulgar } from '../../estado/divulgar';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { montarPagamento } from '../../lib/stripeEmbutido';
import { cores, estilos } from '../../tema';
import { SITE } from '../Login';
import { Avatar } from './Avatar';
import { quando } from './util';

type Passo = 'escolher' | 'plano' | 'pagar' | 'pronto';
type Cobranca = { pedido: number; client_secret: string; chave: string };

const reais = (centavos: number) => `R$ ${(centavos / 100).toFixed(2).replace('.', ',')}`;
const dia = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const resumo = (p: PostSocial) => p.texto || p.destaque || (p.treino ? `Treino concluído: ${p.treino.nome}` : 'Foto');
const fotoDe = (p: PostSocial) => p.midia?.find((m) => m.tipo === 'imagem' && m.url)?.url;
const erroDe = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível concluir agora. Tente de novo.');

export function Divulgar() {
  const { aberta, post: vindo } = useTelaDivulgar();
  const { estado, atualizarSocial } = useLoja();
  const [passo, setPasso] = useState<Passo>('escolher');
  const [post, setPost] = useState<PostSocial | null>(null);
  const [dias, setDias] = useState(7);
  const [dados, setDados] = useState<EstadoDivulgacao | null>(null);
  const [cobranca, setCobranca] = useState<Cobranca | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState('');
  const [fim, setFim] = useState<number | null>(null);
  const eu = estado.social.id;

  const ler = useCallback(() => { lerDivulgacao().then(setDados).catch((e) => setErro(erroDe(e))); }, []);
  useEffect(() => {
    if (!aberta) return;
    setPost(vindo); setPasso(vindo ? 'plano' : 'escolher'); setDias(7); setErro(''); setCobranca(null); setFim(null);
    ler();
  }, [aberta, vindo, ler]);
  const publicacoes = useLista((c) => lerPostsDaPessoa(eu, c), [eu], aberta && passo === 'escolher' && eu > 0);

  const plano = dados?.planos.find((p) => p.dias === dias) ?? dados?.planos[0];
  const pagar = async () => {
    if (!post || !plano) return;
    setAbrindo(true); setErro('');
    try { setCobranca(await pagarDivulgacao(post.id, plano.dias)); setPasso('pagar'); } catch (e) { setErro(erroDe(e)); } finally { setAbrindo(false); }
  };
  /* o pagamento terminou na tela da Stripe: o servidor confere e põe no ar (o Pix pode levar alguns segundos) */
  const terminou = useCallback(async () => {
    if (!cobranca) return;
    let ate: number | null = null;
    for (let i = 0; i < 5 && ate === null; i++) {
      try { ate = (await verPagamento(cobranca.pedido)).fim; } catch { /* tenta de novo */ }
      if (ate === null) await new Promise((r) => { setTimeout(r, 1500); });
    }
    setFim(ate); setPasso('pronto'); ler();
    void atualizarSocial(true);
  }, [cobranca, ler, atualizarSocial]);

  if (aberta && passo === 'pagar' && cobranca) return <Pagamento cobranca={cobranca} aoTerminar={terminou} aoFechar={() => setPasso('plano')} />;

  if (passo === 'pronto') {
    return (
      <Janela aberta={aberta} aoFechar={fecharDivulgar} titulo="Divulgar" centro rodape={<BotaoLargo titulo="Ver divulgações" aoPressionar={() => { setPost(null); setPasso('escolher'); }} />}>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}>
          <T tam={15} cor={cores.texto2}>{fim ? 'A sua publicação está' : 'Quase lá'}</T>
          <T tam={72} peso="200" centro style={{ lineHeight: 84 }}>{fim ? 'No ar' : 'Falta cair'}</T>
          <T tam={15} cor={cores.texto2} centro style={{ lineHeight: 22, maxWidth: 300 }}>{fim ? `Até ${dia(fim)}, no Explorar de quem usa o RONDO.` : 'Assim que o pagamento for confirmado, a divulgação começa sozinha.'}</T>
        </View>
      </Janela>
    );
  }

  if (passo === 'plano' && post) {
    return (
      <Janela
        aberta={aberta} aoFechar={fecharDivulgar} titulo="Divulgar"
        rodape={(
          <View>
            {erro ? <T tam={13.5} cor={cores.erro} centro style={{ lineHeight: 19, marginBottom: 12 }}>{erro}</T> : null}
            <View style={st.rodape}>
              <View style={{ flexShrink: 1 }}>
                <T tam={28} peso="200" linhas={1}>{plano ? reais(plano.valor) : ' '}</T>
                <T tam={13} cor={cores.texto2} linhas={1}>Pagamento único</T>
              </View>
              <BotaoLargo titulo={dados && !dados.pode ? 'Em breve' : 'Pagar'} carregando={abrindo || !dados} desabilitado={!!dados && !dados.pode} aoPressionar={() => { void pagar(); }} style={{ minWidth: 168 }} />
            </View>
          </View>
        )}
      >
        <T tam={14} cor={cores.texto2} style={{ marginBottom: 10 }}>Como vai aparecer</T>
        <Previa post={post} nome={estado.usuario?.nome ?? post.autor.nome} />

        <View style={{ alignItems: 'center', marginTop: 30 }}>
          <T tam={88} peso="200" style={{ lineHeight: 96 }}>{dias}</T>
          <T tam={15} cor={cores.texto2}>dias no Explorar</T>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Por quantos dias" style={st.planos}>
          {(dados?.planos ?? []).map((p) => {
            const meu = p.dias === dias;
            return (
              <Pressable key={p.dias} accessibilityRole="radio" accessibilityState={{ checked: meu }} accessibilityLabel={`${p.dias} dias por ${reais(p.valor)}`} onPress={() => setDias(p.dias)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.plano, hovered && !meu && { backgroundColor: `rgba(${cores.tinta},0.09)` }, meu && st.planoMeu, pressed && { opacity: 0.75 }]}>
                <T tam={15} peso={meu ? '500' : '400'} linhas={1}>{p.dias} dias</T>
                <T tam={13} cor={cores.texto2} linhas={1}>{reais(p.valor)}</T>
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: 26, gap: 14 }}>
          <Linha texto="Entra entre as primeiras publicações do Explorar, revezando com as outras que estão no ar." />
          <Linha texto="Aparece sempre com a palavra Patrocinado." />
          <Linha texto="Se desistir em até 7 dias, com ela ainda no ar, o valor volta inteiro." />
        </View>
        <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(`${SITE}/termos#divulgacao`); }} hitSlop={8} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 6 }}>
          <T tam={14} peso="400" cor={cores.destaque2} style={{ textDecorationLine: 'underline' }}>Regras da divulgação</T>
        </Pressable>
        {dados?.pode && dados.teste ? <T tam={13} cor={cores.texto2} style={{ lineHeight: 19 }}>Modo de teste da Stripe: nada é cobrado, e só a sua conta consegue pagar.</T>
          : dados && !dados.pode ? <T tam={14} cor={cores.texto2} style={{ lineHeight: 21 }}>A divulgação ainda não está à venda. Por enquanto, você vê como vai funcionar.</T> : null}
      </Janela>
    );
  }

  const minhas = dados?.minhas ?? [];
  return (
    <Janela aberta={aberta} aoFechar={fecharDivulgar} titulo="Divulgar" subtitulo="A sua publicação no Explorar de quem usa o RONDO, por alguns dias.">
      {minhas.length ? (
        <View style={{ marginBottom: 30 }}>
          {minhas.map((d, i) => <Andamento key={d.id} d={d} primeira={i === 0} />)}
        </View>
      ) : null}
      <T tam={14} cor={cores.texto2} style={{ marginBottom: 6 }}>Escolha uma publicação sua</T>
      {publicacoes.itens.map((p, i) => (
        <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Divulgar: ${resumo(p)}`} onPress={() => { setErro(''); setPost(p); setPasso('plano'); }}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.linha, i > 0 && st.divisa, (pressed || hovered) && { opacity: 0.75 }]}>
          <Miniatura post={p} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T tam={15} linhas={2} style={{ lineHeight: 21 }}>{resumo(p)}</T>
            <T tam={13} cor={cores.texto2} linhas={1} style={{ marginTop: 2 }}>{p.divulgado_ate ? `No ar até ${dia(p.divulgado_ate)}` : quando(p.quando)}</T>
          </View>
          <Icone nome="setaDireita" tamanho={17} cor={cores.texto3} />
        </Pressable>
      ))}
      {publicacoes.temMais ? (
        <Pressable accessibilityRole="button" onPress={publicacoes.maisItens} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T tam={14} peso="400" cor={cores.texto2}>Ver mais</T></Pressable>
      ) : null}
      {!publicacoes.itens.length ? (
        <T tam={14} cor={cores.texto2} centro style={{ marginTop: 28, lineHeight: 21 }}>{publicacoes.carregando ? 'Carregando...' : publicacoes.erro || 'Publique algo no Feed para poder divulgar.'}</T>
      ) : null}
    </Janela>
  );
}

function Linha({ texto }: { texto: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ marginTop: 2 }}><Icone nome="ok" tamanho={17} cor={cores.destaque2} espessura={2} /></View>
      <T tam={14.5} style={{ flex: 1, lineHeight: 21 }}>{texto}</T>
    </View>
  );
}

/* uma divulgação já paga: o que é, até quando, e quantas vezes apareceu */
function Andamento({ d, primeira }: { d: Divulgacao; primeira: boolean }) {
  const noAr = d.situacao === 'no_ar';
  return (
    <View style={[st.linha, !primeira && st.divisa, { minHeight: 84 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T tam={15} linhas={1}>{resumo(d.post)}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 }}>
          {noAr ? <View style={st.aceso} /> : null}
          <T tam={13} cor={cores.texto2} linhas={1}>{noAr ? `No ar até ${dia(d.fim)}` : d.situacao === 'na_fila' ? `Começa em ${dia(d.inicio)}` : `Terminou em ${dia(d.fim)}`}</T>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T tam={34} peso="200" style={{ lineHeight: 40 }}>{d.vistas.toLocaleString('pt-BR')}</T>
        <T tam={12.5} cor={cores.texto2}>{d.vistas === 1 ? 'vez no Explorar' : 'vezes no Explorar'}</T>
      </View>
    </View>
  );
}

function Miniatura({ post }: { post: PostSocial }) {
  const foto = fotoDe(post);
  if (!foto) return null;
  return <Image source={{ uri: foto }} accessibilityIgnoresInvertColors style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: `rgba(${cores.tinta},0.08)` }} />;
}

function Previa({ post, nome }: { post: PostSocial; nome: string }) {
  const foto = fotoDe(post);
  return (
    <View style={st.previa}>
      <Avatar nome={nome} voce tamanho={38} foto={post.autor.foto ?? undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <T tam={14.5} peso="500" linhas={1} style={{ flexShrink: 1 }}>{nome}</T>
          <T tam={13} cor={cores.texto2} style={{ flexShrink: 0 }}>· Patrocinado</T>
        </View>
        {post.destaque ? <T tam={14} peso="500" linhas={1} style={{ lineHeight: 20 }}>{post.destaque}</T> : null}
        {post.texto ? <T tam={14} linhas={3} style={{ lineHeight: 20 }}>{post.texto}</T> : null}
        {foto ? <Image source={{ uri: foto }} accessibilityIgnoresInvertColors style={{ width: '100%', height: 150, borderRadius: 16, marginTop: 8 }} /> : null}
        {post.treino ? <View style={{ marginTop: 8 }}><ImagemConcluido treino={post.treino} largura={200} /></View> : null}
      </View>
    </View>
  );
}

/* O pagamento da Stripe, em tela inteira. Fora do Modal de propósito: ele prende o foco dentro de si, e a confirmação do banco (3D
   Secure) abre num quadro da Stripe fora dele. O cartão branco é da própria Stripe. */
function Pagamento({ cobranca, aoTerminar, aoFechar }: { cobranca: Cobranca; aoTerminar: () => void; aoFechar: () => void }) {
  const insets = useSafeAreaInsets();
  const alvo = useRef<React.ComponentRef<typeof View>>(null);
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState('');
  const fimRef = useRef(aoTerminar);
  fimRef.current = aoTerminar;
  useEffect(() => {
    let vivo = true;
    let desmontar: (() => void) | null = null;
    montarPagamento(cobranca.chave, cobranca.client_secret, alvo.current as unknown as HTMLElement, () => fimRef.current())
      .then((d) => { if (vivo) { desmontar = d; setPronto(true); } else d(); })
      .catch((e) => { if (vivo) setErro(erroDe(e)); });
    return () => { vivo = false; desmontar?.(); };
  }, [cobranca]);
  return (
    <View accessibilityViewIsModal style={st.pagamento}>
      <FundoTela />
      <View style={[st.topoPagar, { marginTop: insets.top }]}>
        <BotaoFechar aoPressionar={aoFechar} rotulo="Voltar" icone="voltar" />
        <View accessibilityRole="header" style={{ flex: 1 }}><T tam={17} peso="500" centro>Pagamento</T></View>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 12) + 28 }}>
        {erro ? <T tam={14.5} cor={cores.erro} centro style={{ marginTop: 40, lineHeight: 21 }}>{erro}</T> : null}
        {!pronto && !erro ? <ActivityIndicator color={cores.texto} style={{ marginTop: 60 }} /> : null}
        <View ref={alvo} style={[st.folhaPagar, !pronto && { height: 0 }]} />
      </ScrollView>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  rodape: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  previa: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 24, backgroundColor: `rgba(${cores.tinta},0.06)`, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.08)` },
  planos: { flexDirection: 'row', gap: 8, marginTop: 20 },
  plano: { flex: 1, minHeight: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: `rgba(${cores.tinta},0.05)`, borderWidth: 1, borderColor: 'transparent' },
  planoMeu: { backgroundColor: 'rgba(21,128,61,0.22)', borderColor: cores.destaque },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 10 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
  aceso: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22c55e' },
  pagamento: { ...({ position: 'fixed' } as object), top: 0, left: 0, right: 0, bottom: 0, zIndex: 60 },
  topoPagar: { flexDirection: 'row', alignItems: 'center', height: 64, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  folhaPagar: { width: '100%', maxWidth: 1000, alignSelf: 'center', borderRadius: 22, overflow: 'hidden', backgroundColor: '#ffffff' },
}));
