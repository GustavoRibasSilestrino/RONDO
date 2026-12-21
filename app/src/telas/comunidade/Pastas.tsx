/* As peças da Comunidade no desenho de "coleções" (pedido do dono, 2026-12-21, com uma referência: "exatamente da mesma forma").
   - TopoPastas: a sua foto à esquerda; a lupa e o filtro em botões redondos à direita.
   - CartaoPasta: o clube ou o desafio como uma pasta de fotos. Em cima, três fotos espiam por trás de um painel fosco (a mesma
     foto, desfocada) com o botão redondo de entrar; embaixo, o nome centralizado, uma linha com a data ou a categoria e quantos
     são, e os rostinhos de quem está dentro, sobrepostos, com o "+N".
   - VazioPasta: três fotos empilhadas e inclinadas, o título, a frase e o botão em pílula de criar o primeiro.
   - PilulaSecoes: a pílula do pé da tela com Clubes, Desafios e Ranking em ícones, e o + redondo ao lado.
   As cores vêm do tema do app (no claro fica igual à referência; no escuro, a versão escura). */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Pessoa } from '../../api/social';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import type { Retangulo } from '../../lib/botaoMais';
import { useLayoutLargo } from '../../lib/largura';
import { CORES_GRUPO } from '../../lib/grupos';
import { cores, estilos, larguraMax } from '../../tema';
import { Avatar } from './Avatar';

type Estado = { pressed: boolean; hovered?: boolean };

/* ---------- o alto: a sua foto, a lupa e o filtro ---------- */
export function TopoPastas({ aoPerfil, aoBuscar, aoFiltrar, buscando, filtrando }: { aoPerfil: () => void; aoBuscar: () => void; aoFiltrar: (onde: Retangulo) => void; buscando?: boolean; filtrando?: boolean }) {
  const { estado } = useLoja();
  return (
    <View style={st.topo}>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir o seu perfil" onPress={aoPerfil} hitSlop={4} style={({ pressed }) => [st.eu, pressed && { opacity: 0.8 }]}>
        <Avatar nome={estado.usuario?.nome ?? 'Você'} voce tamanho={40} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <BotaoRedondo icone="busca" rotulo={buscando ? 'Fechar a busca' : 'Buscar'} ativo={buscando} aoPressionar={() => aoBuscar()} />
        <BotaoRedondo icone="opcoes" rotulo="Filtrar" ativo={filtrando} aoPressionar={aoFiltrar} />
      </View>
    </View>
  );
}

function BotaoRedondo({ icone, rotulo, ativo, aoPressionar }: { icone: NomeIcone; rotulo: string; ativo?: boolean; aoPressionar: (onde: Retangulo) => void }) {
  const caixa = useRef<React.ElementRef<typeof View>>(null);
  /* mede onde o botão está: o menu do filtro abre colado nele */
  const tocar = () => {
    if (!caixa.current) return;
    caixa.current.measureInWindow((x, y, w, h) => aoPressionar({ x, y, w, h }));
  };
  return (
    <View ref={caixa} collapsable={false}>
    <Pressable
      accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={{ selected: !!ativo }} onPress={tocar} hitSlop={4}
      style={({ pressed, hovered }: Estado) => [st.redondo, ativo && st.redondoAtivo, (pressed || hovered) && !ativo && { backgroundColor: cores.cartao2 }]}
    >
      <Icone nome={icone} tamanho={18} cor={ativo ? cores.fundo : cores.texto} />
    </Pressable>
    </View>
  );
}

/* ---------- a pasta: o clube ou o desafio ---------- */
type Foto = { uri: string | null; cor: number };
export type Pasta = {
  chave: string;
  titulo: string;
  linha: string;                 // "Corrida · Dono", "20 dez – 10 jan"...
  quantos: number;               // membros ou participantes
  fotos: Foto[];                 // de 1 a 3 (a primeira é a capa)
  pessoas: Pessoa[];             // os primeiros de dentro, para os rostinhos
  selo?: string | null;          // "Dono", "Você está", "Começa em 2 dias"...
  dentro: boolean;               // a pessoa já está: o botão vira a seta de abrir
};

export function CartaoPasta({ p, aoAbrir, aoEntrar }: { p: Pasta; aoAbrir: () => void; aoEntrar: () => void }) {
  const capa = p.fotos[0];
  const tom = CORES_GRUPO[capa.cor % CORES_GRUPO.length];
  /* três fotos espiando: a capa no meio-esquerda e as outras ao lado (sem outras, a capa em recortes diferentes) */
  const tres = [p.fotos[1] ?? capa, capa, p.fotos[2] ?? p.fotos[1] ?? capa];
  return (
    <View style={st.pasta}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${p.titulo}`} onPress={aoAbrir} style={({ pressed }) => [pressed && { opacity: 0.92 }]}>
        <View style={[st.pastaCapa, { backgroundColor: tom[1] }]}>
          {capa.uri ? <Image source={{ uri: capa.uri }} blurRadius={Platform.OS === 'web' ? 26 : 40} resizeMode="cover" style={[st.cheia, { transform: [{ scale: 1.3 }] }]} accessibilityIgnoresInvertColors /> : null}
          <View style={[st.cheia, { backgroundColor: `rgba(${cores.tinta},0.06)` }]} />
          {tres.map((f, i) => (
            <View key={i} style={[st.fotinha, { left: `${[4, 33, 62][i]}%`, top: [16, 8, 14][i], zIndex: i === 1 ? 2 : 1 }]}>
              <MiniFoto f={f} deslocar={i === 0 ? 'left' : i === 2 ? 'right' : 'center'} />
            </View>
          ))}
          {/* o painel fosco por cima da metade de baixo das fotos, com o botão redondo */}
          <View style={st.fosco}>
            {capa.uri ? <Image source={{ uri: capa.uri }} blurRadius={Platform.OS === 'web' ? 22 : 34} resizeMode="cover" style={[st.cheia, { transform: [{ scale: 1.4 }] }]} accessibilityIgnoresInvertColors /> : <View style={[st.cheia, { backgroundColor: tom[0] }]} />}
            <View style={[st.cheia, { backgroundColor: 'rgba(255,255,255,0.22)' }]} />
            {p.selo ? (
              <View style={st.selo}><T tam={11.5} peso="500" cor="#ffffff" linhas={1}>{p.selo}</T></View>
            ) : null}
            <Pressable
              accessibilityRole="button" accessibilityLabel={p.dentro ? `Abrir ${p.titulo}` : `Entrar em ${p.titulo}`}
              onPress={p.dentro ? aoAbrir : aoEntrar} hitSlop={6}
              style={({ pressed, hovered }: Estado) => [st.botaoPasta, (pressed || hovered) && { transform: [{ scale: 0.95 }] }]}
            >
              <Icone nome={p.dentro ? 'setaDireita' : 'mais'} tamanho={20} cor="#111111" espessura={2} />
            </Pressable>
          </View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${p.titulo}`} onPress={aoAbrir} style={st.pastaTexto}>
        <T tam={21} peso="500" linhas={2} style={{ textAlign: 'center', letterSpacing: -0.4 }}>{p.titulo}</T>
        <View style={st.pastaLinha}>
          <T tam={14} cor={cores.texto2} linhas={1} style={{ flexShrink: 1 }}>{p.linha}</T>
          <View style={st.ponto} />
          <T tam={14} cor={cores.texto2}>{p.quantos} {p.quantos === 1 ? 'pessoa' : 'pessoas'}</T>
        </View>
        <Rostinhos pessoas={p.pessoas} total={p.quantos} />
      </Pressable>
    </View>
  );
}

function MiniFoto({ f, deslocar }: { f: Foto; deslocar: 'left' | 'center' | 'right' }) {
  const tom = CORES_GRUPO[f.cor % CORES_GRUPO.length];
  return (
    <View style={[st.cheia, { backgroundColor: tom[0], overflow: 'hidden', borderRadius: 16 }]}>
      {f.uri ? (
        <Image source={{ uri: f.uri }} resizeMode="cover" accessibilityIgnoresInvertColors
          style={{ position: 'absolute', top: 0, height: '100%', width: '160%', left: deslocar === 'left' ? 0 : deslocar === 'right' ? '-60%' : '-30%' }} />
      ) : null}
    </View>
  );
}

/* os rostinhos sobrepostos de quem está dentro, e o "+N" dos outros */
function Rostinhos({ pessoas, total }: { pessoas: Pessoa[]; total: number }) {
  const mostra = pessoas.slice(0, 3);
  const resto = Math.max(0, total - mostra.length);
  if (!mostra.length) return null;
  return (
    <View style={st.rostos} accessibilityElementsHidden importantForAccessibility="no">
      {mostra.map((x, i) => (
        <View key={x.id} style={[st.rosto, { marginLeft: i ? -8 : 0, zIndex: 5 - i }]}>
          <Avatar nome={x.nome} voce={x.voce} tamanho={26} foto={x.foto ?? undefined} />
        </View>
      ))}
      {resto ? <View style={[st.rosto, st.mais]}><T tam={11} peso="500" cor={cores.texto2}>+{resto}</T></View> : null}
    </View>
  );
}

/* os rostinhos de cada pasta vêm do servidor, um pedido por pasta, só quando ela aparece */
export function usePessoas(ler: () => Promise<{ itens: Pessoa[] }>, chave: string): Pessoa[] {
  const [lista, setLista] = useState<Pessoa[]>([]);
  useEffect(() => {
    let vivo = true;
    ler().then((r) => { if (vivo) setLista(r.itens.slice(0, 3)); }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return lista;
}

/* ---------- vazio: as fotos empilhadas, o título, a frase e o botão ---------- */
const FOTOS_VAZIO = [
  require('../../../assets/cenas/serra-dia.webp'),
  require('../../../assets/cenas/picos-noite.webp'),
  require('../../../assets/cenas/trilha-r.webp'),
];
export function VazioPasta({ titulo, frase, acao, aoAcao }: { titulo: string; frase: string; acao: string; aoAcao: () => void }) {
  return (
    <View style={st.vazio}>
      <View style={st.pilha} accessibilityElementsHidden importantForAccessibility="no">
        <View style={[st.folha, { transform: [{ rotate: '-11deg' }, { translateX: -44 }, { translateY: 6 }] }]}><Image source={FOTOS_VAZIO[0]} style={st.cheia} resizeMode="cover" /></View>
        <View style={[st.folha, { transform: [{ rotate: '9deg' }, { translateX: 46 }, { translateY: -2 }] }]}><Image source={FOTOS_VAZIO[1]} style={st.cheia} resizeMode="cover" /></View>
        <View style={[st.folha, st.folhaFrente]}><Image source={FOTOS_VAZIO[2]} style={st.cheia} resizeMode="cover" /></View>
      </View>
      <T tam={22} peso="500" style={{ textAlign: 'center', letterSpacing: -0.4, marginTop: 34 }}>{titulo}</T>
      <T tam={15} cor={cores.texto2} style={{ textAlign: 'center', marginTop: 6, lineHeight: 21 }}>{frase}</T>
      <Pressable accessibilityRole="button" onPress={aoAcao} style={({ pressed, hovered }: Estado) => [st.pilulaAcao, (pressed || hovered) && { opacity: 0.88 }]}>
        <T tam={15.5} peso="500" cor="#ffffff">{acao}</T>
      </Pressable>
    </View>
  );
}

/* ---------- o pé: a pílula das seções e o + ---------- */
export type Secao = 'grupos' | 'desafios' | 'ranking';
const SECOES: { id: Secao; icone: NomeIcone; nome: string }[] = [
  { id: 'grupos', icone: 'grupo', nome: 'Clubes' },
  { id: 'desafios', icone: 'trofeu', nome: 'Desafios' },
  { id: 'ranking', icone: 'medalha', nome: 'Ranking' },
];

export function PilulaSecoes({ valor, aoMudar, aoCriar }: { valor: Secao; aoMudar: (s: Secao) => void; aoCriar: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { largo } = useLayoutLargo();   // no computador não há barra de abas embaixo
  return (
    <View pointerEvents="box-none" style={[st.pe, { bottom: insets.bottom + (largo ? 28 : 16 + 64 + 12) }]}>
      <View pointerEvents="box-none" style={[st.peMiolo, { width: largo ? '100%' : Math.min(width, larguraMax) }]}>
        <View accessibilityRole="tablist" style={st.pilula}>
          {SECOES.map((s) => {
            const ativa = s.id === valor;
            return (
              <Pressable
                key={s.id} accessibilityRole="tab" accessibilityLabel={s.nome} accessibilityState={{ selected: ativa }} onPress={() => aoMudar(s.id)}
                style={({ pressed, hovered }: Estado) => [st.secao, ativa && st.secaoAtiva, (pressed || hovered) && !ativa && { backgroundColor: cores.cartao2 }]}
              >
                <Icone nome={s.icone} tamanho={21} cor={ativa ? cores.texto : cores.texto3} espessura={ativa ? 2 : 1.6} />
              </Pressable>
            );
          })}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Criar clube ou desafio" onPress={aoCriar}
          style={({ pressed, hovered }: Estado) => [st.criar, (pressed || hovered) && { transform: [{ scale: 0.95 }] }]}>
          <Icone nome="mais" tamanho={26} cor={cores.fundo} espessura={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  cheia: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 6 },
  eu: { borderRadius: 22, padding: 2, backgroundColor: cores.cartao2 },
  redondo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha, boxShadow: `0 6px 16px -10px ${cores.sombra}` },
  redondoAtivo: { backgroundColor: cores.texto, borderColor: cores.texto },

  pasta: { marginTop: 26 },
  pastaCapa: { height: 172, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: cores.linha },
  fotinha: { position: 'absolute', width: '34%', height: 118, borderRadius: 18, padding: 2.5, backgroundColor: 'rgba(255,255,255,0.92)', boxShadow: '0 8px 18px -10px rgba(0,0,0,0.45)' },
  fosco: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, borderRadius: 30, overflow: 'hidden', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.35)', zIndex: 3, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 18, ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as object) : null) },
  botaoPasta: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', boxShadow: '0 6px 14px -6px rgba(0,0,0,0.35)' },
  selo: { position: 'absolute', left: 18, bottom: 34, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.38)', maxWidth: '62%' },
  pastaTexto: { alignItems: 'center', paddingTop: 16, paddingHorizontal: 8 },
  pastaLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, maxWidth: '100%' },
  ponto: { width: 4, height: 4, borderRadius: 2, backgroundColor: cores.texto3 },
  rostos: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  rosto: { borderRadius: 15, borderWidth: 2, borderColor: cores.fundo, backgroundColor: cores.fundo },
  mais: { marginLeft: -8, height: 30, minWidth: 30, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao2 },

  vazio: { alignItems: 'center', paddingTop: 54, paddingBottom: 20, paddingHorizontal: 12 },
  pilha: { width: 170, height: 200, alignItems: 'center', justifyContent: 'center' },
  folha: { position: 'absolute', width: 142, height: 178, borderRadius: 18, overflow: 'hidden', borderWidth: 3, borderColor: '#ffffff', backgroundColor: cores.cartao2, boxShadow: '0 14px 28px -14px rgba(0,0,0,0.55)' },
  folhaFrente: { width: 156, height: 192, zIndex: 2, transform: [{ translateY: 14 }] },
  pilulaAcao: { marginTop: 22, minHeight: 50, paddingHorizontal: 34, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.acao },

  pe: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  peMiolo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  pilula: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 30, backgroundColor: cores.painel, borderWidth: 1, borderColor: cores.linha, boxShadow: `0 10px 26px -14px ${cores.sombra}`, ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(16px)' } as object) : null) },
  secao: { width: 50, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  secaoAtiva: { backgroundColor: cores.cartao2 },
  criar: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.texto, boxShadow: `0 12px 26px -12px ${cores.sombra}` },
}));
