/* O PROVADOR (pedido do dono, 2026-12-22, a partir da referência de três telas "Outfits" que ele mandou): onde a pessoa vê o
   mascote e troca as roupas dele. Abre pela aba do cabide, no perfil. São três estados com o MESMO mascote em 3D por trás, que
   não recarrega ao passar de um para o outro:
     inicio  o mascote de corpo inteiro, o nome do outfit, o cartão de boas-vindas (uma vez) e a barra de baixo;
     pecas   a grade com todas as peças, a busca e o filtro por parte do corpo;
     look    o mascote de perto na parte escolhida e, embaixo, as peças dela para vestir e tirar.
   As próximas roupas chegam pelas missões: os lugares delas aparecem como "Em breve", sem nome nem foto inventados.
   No computador, o outfit abre com as peças numa coluna à direita. */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampoFlutuante } from '../../componentes/CampoFlutuante';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { Janela } from '../../componentes/Janela';
import { MenuMais } from '../../componentes/MenuMais';
import { FOTOS_MASCOTE, PalcoMascote } from '../../componentes/PalcoMascote';
import { Botao, EscuroContexto, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import type { Retangulo } from '../../lib/botaoMais';
import { alternarPeca, apagarLook, lookAtual, LOOK_MAX, LOOKS_MAX, novoLook, vestidas } from '../../lib/personagem';
import { naoFicaVazia, PARTES, PECAS, type ParteCorpo, type Peca } from '../../lib/roupas';
import { FONTE, VERDE } from '../../tema';
import type { Midia, Personagem } from '../../tipos';
import { Avatar } from '../comunidade/Avatar';
import { BotaoQuadrado, BotaoReto, CORES, foco, FundoPalco, NomeDegrade, PALCO } from './base';
import { FotoComMascote } from './FotoComMascote';

type Vista = 'inicio' | 'pecas' | 'look';
type Dialogo = 'novo' | 'renomear' | 'duplicar' | 'excluir';
const BARRA = 64;
const VAO = 10;
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const tocar = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

export function Provador({ aberto, parteInicial, aoFechar, aoMissoes, aoUsarFoto }: {
  aberto: boolean; parteInicial?: ParteCorpo; aoFechar: () => void; aoMissoes: () => void; aoUsarFoto: (m: Midia) => void;
}) {
  const { estado, commit } = useLoja();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const largo = width >= 900;
  const p = estado.personagem;

  const [vista, setVista] = useState<Vista>('inicio');
  const [parte, setParte] = useState<ParteCorpo>('pernas');
  const [baixa, setBaixa] = useState(false);          // a folha das peças recolhida, para ver mais do mascote
  const [camera, setCamera] = useState(false);
  const [menu, setMenu] = useState<Retangulo | null>(null);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [nome, setNome] = useState('');
  const [erroNome, setErroNome] = useState('');
  const pontos = useRef<React.ElementRef<typeof View>>(null);
  useEffect(() => {
    if (!aberto) return;
    setVista(parteInicial ? 'look' : 'inicio'); if (parteInicial) setParte(parteInicial);
    setBaixa(false); setDialogo(null); setMenu(null);
  }, [aberto, parteInicial]);

  if (!p) return null;
  const mudar = (f: (x: Personagem) => void) => commit((e) => { if (e.personagem) f(e.personagem); });
  const look = lookAtual(p);
  const usando = vestidas(look);
  const indice = p.looks.indexOf(look);
  const proximo = p.looks.length > 1 ? p.looks[(indice + 1) % p.looks.length] : null;
  const trocarLook = (passo: number) => { tocar(); mudar((x) => { x.look = x.looks[(indice + passo + x.looks.length) % x.looks.length].id; }); };
  const boasVindas = !p.viuProvador;

  const voltar = () => { if (vista === 'inicio') aoFechar(); else setVista('inicio'); };
  const abrirParte = (x: ParteCorpo) => { setParte(x); setBaixa(false); setVista('look'); };
  const abrirMenu = () => {
    const el = pontos.current;
    if (!el) { setMenu({ x: width - 60, y: insets.top + 12, w: 44, h: 44 }); return; }
    el.measureInWindow((x, y, w, h) => setMenu({ x, y, w, h }));
  };
  const abrirDialogo = (d: Dialogo) => { setMenu(null); setErroNome(''); setNome(d === 'renomear' ? look.nome : ''); setDialogo(d); };
  const cheioDeLooks = p.looks.length >= LOOKS_MAX;
  const confirmarNome = () => {
    const n = nome.replace(/\s+/g, ' ').trim();
    if (!n) { setErroNome('Dê um nome para o outfit.'); return; }
    if (dialogo === 'renomear') mudar((x) => { lookAtual(x).nome = n.slice(0, LOOK_MAX); });
    else mudar((x) => novoLook(x, n));   // o outfit novo começa com as roupas do atual
    const criou = dialogo !== 'renomear';
    setDialogo(null);
    if (criou) abrirParte(parte);
  };

  /* as medidas: o que cobre o mascote em cima e embaixo, para ele ficar no espaço livre */
  const topo = insets.top + 66;
  const pe = BARRA + insets.bottom;
  const folha = largo ? 0 : baixa ? 176 + insets.bottom : Math.round(Math.min(Math.max(height * 0.5, 340), 480));
  const base = vista === 'look' ? folha : pe + (boasVindas ? (height < 700 ? 24 : 56) : 92);
  const espiaAltura = Math.max(240, height - topo - 24 - pe - 72);
  const espiaLargura = largo ? Math.round(espiaAltura * 0.38) : 46;
  const lateral = largo && vista === 'look' ? 440 : 0;

  return (
    <Modal visible={aberto} animationType="slide" onRequestClose={voltar} statusBarTranslucent>
      <EscuroContexto.Provider value>
        <View style={{ flex: 1, backgroundColor: PALCO.fundo, overflow: 'hidden' }}>
          <FundoPalco />

          <PalcoMascote
            corpo={p.corpo} pecas={usando} foco={vista === 'look' ? parte : 'corpo'} topo={topo} base={base}
            style={[StyleSheet.absoluteFill, { right: vista === 'inicio' && !largo ? 46 : lateral, left: vista === 'inicio' && !largo ? 46 : 0 }, vista === 'pecas' && { opacity: 0 }]}
          />

          {vista === 'pecas' ? <Grade largura={width} altura={height} topo={insets.top} fundo={insets.bottom} usando={usando} aoEscolher={(x) => { if (!usando.includes(x.id)) mudar((y) => alternarPeca(y, x.id)); abrirParte(x.parte); }} aoMissoes={aoMissoes} aoVoltar={voltar} /> : null}

          {/* o alto: voltar, o título e a ação da direita */}
          {vista !== 'pecas' ? (
            <View pointerEvents="box-none" style={[st.topo, { paddingTop: insets.top + 12, right: lateral }]}>
              <BotaoQuadrado icone="voltar" rotulo={vista === 'inicio' ? 'Fechar o provador' : 'Voltar ao personal'} aoPressionar={voltar} />
              <View pointerEvents="none" style={st.titulo}>
                <T tam={17} peso="500" centro linhas={1}>{vista === 'inicio' ? 'Provador' : look.nome}</T>
                {vista === 'inicio' ? <NomeDegrade texto={look.nome} /> : null}
              </View>
              {vista === 'inicio' ? (
                <BotaoQuadrado icone="mais" rotulo="Criar um outfit novo" aoPressionar={() => abrirDialogo('novo')} />
              ) : (
                <View ref={pontos} collapsable={false}><BotaoQuadrado icone="pontos" rotulo="Mais opções do outfit" aoPressionar={abrirMenu} /></View>
              )}
            </View>
          ) : null}

          {/* o próximo outfit (ou o convite para criar um), espiando na borda direita, fora de foco */}
          {vista === 'inicio' ? (
            <Pressable
              accessibilityRole="button" accessibilityLabel={proximo ? `Ver o próximo outfit: ${proximo.nome}` : 'Criar um outfit novo'}
              onPress={() => (proximo ? trocarLook(1) : abrirDialogo('novo'))}
              style={(e) => [st.espia, { top: topo + 24, height: espiaAltura, width: espiaLargura }, foco(e)]}
            >
              <Image source={FOTOS_MASCOTE.homem.corpo} blurRadius={Platform.OS === 'web' ? 5 : 10} resizeMode="contain" style={{ position: 'absolute', top: 0, left: 8 - espiaAltura * 0.095, height: espiaAltura, width: espiaAltura * (620 / 1200), opacity: proximo ? 0.8 : 0.45 }} accessibilityIgnoresInvertColors />
            </Pressable>
          ) : null}

          {vista === 'inicio' ? (
            <>
              {boasVindas ? (
                <View style={[st.cartaoCaixa, { bottom: pe + 20 }]}>
                  <View style={st.cartao}>
                    <T tam={19} peso="500" centro style={{ lineHeight: 26 }}>Bem-vindo ao provador</T>
                    <T tam={14} cor={CORES.texto2} centro style={{ lineHeight: 21, marginTop: 8, marginBottom: 16 }}>
                      Aqui você veste {p.nome} com as roupas que ganhar nas missões. Dá para montar vários outfits e trocar quando quiser.
                    </T>
                    <BotaoReto titulo="Entendi" aoPressionar={() => mudar((x) => { x.viuProvador = true; })} />
                  </View>
                  <View pointerEvents="none" style={st.medalhao}>
                    <LinearGradient colors={['#22c55e', '#0f766e']} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={StyleSheet.absoluteFill} />
                    <View><Icone nome="cabide" tamanho={22} cor="#ffffff" /></View>
                  </View>
                </View>
              ) : (
                <View style={[st.troca, { bottom: pe + 20 }]}>
                  {proximo ? <BotaoQuadrado icone="voltar" rotulo="Outfit anterior" aoPressionar={() => trocarLook(-1)} /> : null}
                  <BotaoReto titulo="Trocar as roupas" icone="cabide" aoPressionar={() => abrirParte(parte)} style={{ flex: 1 }} />
                  {proximo ? <View style={{ transform: [{ scaleX: -1 }] }}><BotaoQuadrado icone="voltar" rotulo="Próximo outfit" aoPressionar={() => trocarLook(1)} /></View> : null}
                </View>
              )}
              <View style={[st.barra, { paddingBottom: insets.bottom, height: pe }]}>
                <View accessibilityRole="tablist" style={st.barraMiolo}>
                  <ItemBarra icone="trofeu" rotulo="Missões" aoPressionar={aoMissoes} />
                  <ItemBarra icone="grade" rotulo="Todas as peças" aoPressionar={() => setVista('pecas')} />
                  <ItemBarra icone="camera" rotulo={`Tirar foto com ${p.nome}`} aoPressionar={() => setCamera(true)} />
                  <ItemBarra icone="cabide" rotulo="Provador" ativo aoPressionar={() => {}} />
                  <ItemBarra rotulo="Voltar ao perfil" aoPressionar={aoFechar}><Avatar nome={estado.usuario?.nome ?? 'Você'} voce tamanho={26} /></ItemBarra>
                </View>
              </View>
            </>
          ) : null}

          {vista === 'look' ? (
            <Folha
              largo={largo} altura={folha} fundo={insets.bottom} topo={insets.top} baixa={baixa} aoBaixar={setBaixa}
              parte={parte} aoParte={(x) => { tocar(); setParte(x); }} usando={usando}
              aoPeca={(x) => { tocar(); mudar((y) => alternarPeca(y, x.id)); }} aoMissoes={aoMissoes}
            />
          ) : null}
        </View>
      </EscuroContexto.Provider>

      {/* as janelas e o menu do app ficam fora do contexto escuro: seguem o tema da pessoa */}
      <MenuMais
        aberto={menu !== null} aoFechar={() => setMenu(null)} rotulo="Opções do outfit" ancora={menu}
        itens={[
          { rotulo: 'Renomear', aoPressionar: () => abrirDialogo('renomear') },
          { rotulo: 'Duplicar', desligado: cheioDeLooks, aoPressionar: () => abrirDialogo('duplicar') },
          { rotulo: 'Excluir', desligado: p.looks.length < 2, aoPressionar: () => abrirDialogo('excluir') },
        ]}
      />
      <Janela aberta={dialogo !== null && dialogo !== 'excluir'} aoFechar={() => setDialogo(null)} titulo={dialogo === 'renomear' ? 'Renomear o outfit' : dialogo === 'duplicar' ? 'Duplicar o outfit' : 'Novo outfit'}>
        {cheioDeLooks && dialogo !== 'renomear' ? (
          <T tam={14.5} style={{ lineHeight: 22 }}>Você já tem {LOOKS_MAX} outfits, que é o máximo. Exclua um para criar outro.</T>
        ) : (
          <View style={{ gap: 14 }}>
            {dialogo !== 'renomear' ? <T tam={14} style={{ lineHeight: 21 }}>Ele começa com as roupas de {look.nome}. Depois é só trocar.</T> : null}
            <CampoFlutuante rotulo="Nome do outfit" value={nome} maxLength={LOOK_MAX} erro={erroNome || undefined} autoFocus autoCapitalize="sentences" returnKeyType="done" onChangeText={(t) => { setNome(t); setErroNome(''); }} onSubmitEditing={confirmarNome} />
            <Botao titulo={dialogo === 'renomear' ? 'Salvar' : 'Criar outfit'} aoPressionar={confirmarNome} />
          </View>
        )}
      </Janela>
      <Janela aberta={dialogo === 'excluir'} aoFechar={() => setDialogo(null)} titulo="Excluir o outfit">
        <View style={{ gap: 14 }}>
          <T tam={14.5} style={{ lineHeight: 22 }}>{look.nome} sai da sua lista. As peças continuam suas.</T>
          <Botao tipo="perigo" titulo="Excluir" aoPressionar={() => { mudar((x) => apagarLook(x, look.id)); setDialogo(null); }} />
          <Botao tipo="discreto" titulo="Cancelar" aoPressionar={() => setDialogo(null)} />
        </View>
      </Janela>
      <FotoComMascote aberta={camera} aoFechar={() => setCamera(false)} aoUsar={(m) => { setCamera(false); aoUsarFoto(m); }} />
    </Modal>
  );
}

/* ---------- a barra de baixo ---------- */
function ItemBarra({ icone, rotulo, ativo, aoPressionar, children }: { icone?: NomeIcone; rotulo: string; ativo?: boolean; aoPressionar: () => void; children?: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={rotulo} accessibilityState={{ selected: !!ativo }} onPress={aoPressionar} style={(e: { pressed: boolean; hovered?: boolean }) => [st.itemBarra, e.pressed && { opacity: 0.6 }, foco(e)]}>
      {(e: { pressed: boolean; hovered?: boolean }) => (
        <>
          {children ?? <Icone nome={icone!} tamanho={24} cor={ativo || e.hovered ? '#ffffff' : CORES.texto3} />}
          {ativo ? <View style={st.traco} /> : null}
        </>
      )}
    </Pressable>
  );
}

/* ---------- o cartão de uma peça ---------- */
function CartaoPeca({ peca, largura, vestida, aoPressionar }: { peca: Peca; largura: number; vestida: boolean; aoPressionar: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${peca.nome}${vestida ? ', vestindo' : ''}`} accessibilityState={{ selected: vestida }} onPress={aoPressionar}
      style={(e: { pressed: boolean; hovered?: boolean }) => [st.peca, { width: largura, height: largura * 1.24 }, (e.hovered || e.pressed) && { backgroundColor: PALCO.cartao2 }, vestida && st.pecaVestida, foco(e)]}
    >
      <Image source={peca.foto} resizeMode="contain" style={{ width: '82%', flex: 1 }} accessibilityIgnoresInvertColors />
      <T tam={12.5} peso="400" centro linhas={1} style={st.pecaNome}>{peca.nome}</T>
      {vestida ? <View style={st.ok}><Icone nome="ok" tamanho={13} cor="#ffffff" /></View> : null}
    </Pressable>
  );
}
/* o lugar de uma peça que ainda não chegou */
function EmBreve({ icone, largura }: { icone: NomeIcone; largura: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[st.peca, { width: largura, height: largura * 1.24, backgroundColor: '#1c1c1c' }]}>
      <View style={{ flex: 1, justifyContent: 'center' }}><Icone nome={icone} tamanho={Math.round(largura * 0.34)} cor="#6b6b6b" /></View>
      <T tam={12.5} centro linhas={1} cor={CORES.texto3} style={st.pecaNome}>Em breve</T>
    </View>
  );
}

/* ---------- pílula com miniatura (o filtro das duas telas) ---------- */
function Pilula({ titulo, ativo, aoPressionar, foto, icone, quantos }: { titulo: string; ativo: boolean; aoPressionar: () => void; foto?: Peca['foto']; icone?: NomeIcone; quantos?: number }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: ativo }} accessibilityLabel={quantos === undefined ? titulo : `${titulo}: ${quantos} ${quantos === 1 ? 'peça' : 'peças'}`} onPress={aoPressionar}
      style={(e: { pressed: boolean; hovered?: boolean }) => [st.pilula, (e.hovered || e.pressed) && { backgroundColor: PALCO.cartao2 }, ativo && { backgroundColor: VERDE.botao }, foco(e)]}
    >
      {foto ? <Image source={foto} resizeMode="contain" style={{ width: 30, height: 30 }} accessibilityIgnoresInvertColors /> : icone ? <Icone nome={icone} tamanho={20} cor={ativo ? '#ffffff' : CORES.texto2} /> : null}
      <T tam={14} peso={ativo ? '500' : '300'} cor={ativo ? '#ffffff' : CORES.texto2} linhas={1}>{titulo}</T>
      {quantos !== undefined ? <View style={[st.quantos, ativo && { backgroundColor: 'rgba(0,0,0,0.28)' }]}><T tam={11.5} peso="400" cor="#ffffff" style={{ fontVariant: ['tabular-nums'] }}>{quantos}</T></View> : null}
    </Pressable>
  );
}

/* ---------- todas as peças ---------- */
function Grade({ largura, altura, topo, fundo, usando, aoEscolher, aoMissoes, aoVoltar }: {
  largura: number; altura: number; topo: number; fundo: number; usando: string[]; aoEscolher: (p: Peca) => void; aoMissoes: () => void; aoVoltar: () => void;
}) {
  const [filtro, setFiltro] = useState<ParteCorpo | 'todas'>('todas');
  const [buscando, setBuscando] = useState(false);
  const [q, setQ] = useState('');
  const termo = semAcento(q.trim());
  const achadas = PECAS.filter((x) => (filtro === 'todas' || x.parte === filtro) && (!termo || semAcento(`${x.nome} ${x.tipo}`).includes(termo)));
  /* as colunas inteiras no meio e, nas bordas, uma coluna cortada de cada lado, como na referência */
  const n = Math.max(2, Math.floor(largura / 190));
  const c = (largura - (n + 1) * VAO) / (n + 0.62);
  const linhas = useMemo(() => {
    const icones = filtro === 'todas' ? PARTES.map((x) => x.icone) : [PARTES.find((x) => x.id === filtro)!.icone];
    const total = termo ? Math.ceil(achadas.length / n) : Math.max(Math.ceil(achadas.length / n) + 1, Math.ceil((altura - topo - 120) / (c * 1.24 + VAO)));
    let k = 0;
    const lugar = () => icones[k++ % icones.length];
    return Array.from({ length: total }, (_, i) => ({ esq: lugar(), dir: lugar(), meio: Array.from({ length: n }, (__, j) => achadas[i * n + j] ?? lugar()) }));
  }, [filtro, termo, achadas, n, altura, topo, c]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: PALCO.fundo }]}>
      {achadas.length === 0 && termo ? (
        <View style={st.nada}>
          <T tam={16} peso="500" centro>Nenhuma peça com “{q.trim()}”</T>
          <T tam={14} cor={CORES.texto2} centro style={{ lineHeight: 21 }}>Tente outro nome ou veja todas as peças.</T>
          <BotaoReto titulo="Ver todas" aoPressionar={() => { setQ(''); setFiltro('todas'); setBuscando(false); }} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: topo + 84, paddingBottom: fundo + 96, gap: VAO }}>
          {linhas.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: VAO, marginLeft: -(c * 0.69), width: largura + c * 1.38 }}>
              {termo ? <View style={{ width: c }} /> : <EmBreve icone={l.esq} largura={c} />}
              {l.meio.map((x, j) => (typeof x === 'string' ? (termo ? <View key={j} style={{ width: c }} /> : <EmBreve key={j} icone={x} largura={c} />) : <CartaoPeca key={x.id} peca={x} largura={c} vestida={usando.includes(x.id)} aoPressionar={() => aoEscolher(x)} />))}
              {termo ? null : <EmBreve icone={l.dir} largura={c} />}
            </View>
          ))}
          <View style={st.fimGrade}>
            <T tam={14} cor={CORES.texto2} centro style={{ lineHeight: 21 }}>As próximas roupas chegam pelas missões.</T>
            <BotaoReto tipo="contorno" titulo="Ver as missões" aoPressionar={aoMissoes} style={{ alignSelf: 'stretch' }} />
          </View>
        </ScrollView>
      )}

      <LinearGradient pointerEvents="none" colors={[PALCO.fundo, 'rgba(18,18,18,0.86)', 'rgba(18,18,18,0)']} locations={[0, 0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: topo + 118 }} />
      <View pointerEvents="box-none" style={[st.topo, { paddingTop: topo + 12 }]}>
        <BotaoQuadrado icone="voltar" rotulo="Voltar ao personal" aoPressionar={aoVoltar} />
        {buscando ? (
          <View style={st.busca}>
            <Icone nome="busca" tamanho={18} cor={CORES.texto2} />
            <TextInput value={q} onChangeText={setQ} autoFocus placeholder="Buscar uma peça" placeholderTextColor={CORES.texto3} selectionColor="#86efac" accessibilityLabel="Buscar uma peça de roupa" returnKeyType="search" autoCorrect={false} style={st.buscaTexto} />
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar a busca" hitSlop={10} onPress={() => { setQ(''); setBuscando(false); }} style={(e) => [{ padding: 6 }, foco(e)]}><Icone nome="fechar" tamanho={16} cor={CORES.texto2} /></Pressable>
          </View>
        ) : (
          <BotaoQuadrado icone="busca" rotulo="Buscar uma peça" aoPressionar={() => setBuscando(true)} />
        )}
        <BotaoQuadrado icone="cabide" rotulo="Ver no personal" cheio aoPressionar={aoVoltar} />
      </View>

      <LinearGradient pointerEvents="none" colors={['rgba(18,18,18,0)', 'rgba(18,18,18,0.9)', PALCO.fundo]} locations={[0, 0.5, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: fundo + 120 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[st.filtros, { bottom: fundo + 18 }]} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, flexGrow: 1, justifyContent: 'center' }}>
        <Pilula titulo="Todas" icone="cabide" ativo={filtro === 'todas'} aoPressionar={() => setFiltro('todas')} />
        {PARTES.map((x) => { const f = PECAS.find((y) => y.parte === x.id)?.foto; return <Pilula key={x.id} titulo={x.nome} foto={f} icone={x.icone} ativo={filtro === x.id} aoPressionar={() => setFiltro(x.id)} />; })}
      </ScrollView>
    </View>
  );
}

/* ---------- a folha do outfit: as partes do corpo, as categorias e as peças ---------- */
function Folha({ largo, altura, fundo, topo, baixa, aoBaixar, parte, aoParte, usando, aoPeca, aoMissoes }: {
  largo: boolean; altura: number; fundo: number; topo: number; baixa: boolean; aoBaixar: (v: boolean) => void;
  parte: ParteCorpo; aoParte: (p: ParteCorpo) => void; usando: string[]; aoPeca: (p: Peca) => void; aoMissoes: () => void;
}) {
  const [tipo, setTipo] = useState<string | null>(null);
  const [recado, setRecado] = useState('');
  const [w, setW] = useState(0);
  useEffect(() => { setTipo(null); setRecado(''); }, [parte]);
  const daParte = PECAS.filter((x) => x.parte === parte);
  const tipos = [...new Set(daParte.map((x) => x.tipo))];
  const lista = daParte.filter((x) => !tipo || x.tipo === tipo);
  const info = PARTES.find((x) => x.id === parte)!;
  const c = (w - 40 - 2 * VAO) / 3;
  /* arrastar a alça para baixo recolhe a folha, para cima abre; tocar nela faz o mesmo */
  const alca = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8,
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dy) > 18) baixar.current(g.dy > 0); },
  })).current;
  const baixar = useRef(aoBaixar); baixar.current = aoBaixar;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[st.folha, largo ? { top: 0, right: 0, bottom: 0, width: 440, paddingTop: topo + 24 } : { left: 0, right: 0, bottom: 0, height: altura }]}>
      {largo ? null : (
        <View {...alca.panHandlers}>
          <Pressable accessibilityRole="button" accessibilityLabel={baixa ? 'Abrir a lista de peças' : 'Recolher a lista de peças'} accessibilityState={{ expanded: !baixa }} onPress={() => aoBaixar(!baixa)} hitSlop={{ top: 12, bottom: 0 }} style={(e) => [st.alca, foco(e)]}><View style={st.alcaTraco} /></Pressable>
        </View>
      )}
      <View accessible accessibilityLabel={`${usando.length} de ${PECAS.length} peças vestidas`} style={st.contagem}>
        <Icone nome="cabide" tamanho={17} cor="#ffffff" />
        <T tam={15} peso="500" style={{ fontVariant: ['tabular-nums'] }}>{usando.length}</T>
        <T tam={15} cor={CORES.texto3} style={{ fontVariant: ['tabular-nums'], marginLeft: -4 }}>/ {PECAS.length}</T>
      </View>
      <View accessibilityRole="tablist" style={st.partes}>
        {PARTES.map((x) => (
          <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: x.id === parte }} onPress={() => aoParte(x.id)} style={(e: { pressed: boolean; hovered?: boolean }) => [st.parte, foco(e)]}>
            {(e: { pressed: boolean; hovered?: boolean }) => <T tam={16} peso={x.id === parte ? '500' : '400'} cor={x.id === parte ? '#ffffff' : e.hovered ? CORES.texto2 : '#8a8a8a'} linhas={1}>{x.nome}</T>}
          </Pressable>
        ))}
      </View>

      {baixa && !largo ? null : (
        <>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: fundo + 92 }}>
            {tipos.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 14 }}>
                {tipos.length > 1 ? <Pilula titulo="Todas" icone={info.icone} ativo={!tipo} quantos={daParte.length} aoPressionar={() => setTipo(null)} /> : null}
                {tipos.map((t) => <Pilula key={t} titulo={t} foto={daParte.find((x) => x.tipo === t)!.foto} quantos={daParte.filter((x) => x.tipo === t).length} ativo={tipo === t || tipos.length === 1} aoPressionar={() => setTipo(t)} />)}
              </ScrollView>
            ) : null}
            {lista.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: VAO }}>
                {w > 0 ? lista.map((x) => (
                  <CartaoPeca key={x.id} peca={x} largura={c} vestida={usando.includes(x.id)}
                    aoPressionar={() => { if (usando.includes(x.id) && naoFicaVazia(x.parte)) { setRecado(`Esta peça não sai, só troca. Quando você ganhar outra para ${x.parte === 'pes' ? 'os pés' : 'as pernas'}, é só tocar nela.`); return; } setRecado(''); aoPeca(x); }} />
                )) : null}
                {w > 0 ? Array.from({ length: (3 - (lista.length % 3)) % 3 }, (_, i) => <EmBreve key={i} icone={info.icone} largura={c} />) : null}
              </View>
            ) : (
              <View style={st.vazio}>
                <Icone nome={info.icone} tamanho={40} cor={CORES.texto3} />
                <T tam={15.5} peso="500" centro>Nenhuma peça ainda</T>
                <T tam={14} cor={CORES.texto2} centro style={{ lineHeight: 21 }}>{info.vazio}</T>
              </View>
            )}
          </ScrollView>
          <View pointerEvents="box-none" style={[st.rodape, { paddingBottom: fundo + 16 }]}>
            <LinearGradient pointerEvents="none" colors={['rgba(18,18,18,0)', PALCO.fundo]} locations={[0, 0.45]} style={StyleSheet.absoluteFill} />
            {/* o recado fica junto do botão, por cima da grade: não empurra as peças do lugar */}
            <View accessibilityLiveRegion="polite" style={recado ? st.recado : null}>{recado ? <T tam={13.5} cor={CORES.texto} centro style={{ lineHeight: 20 }}>{recado}</T> : null}</View>
            <BotaoReto tipo="contorno" titulo="Ganhar mais roupas" aoPressionar={aoMissoes} />
          </View>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  topo: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16 },
  titulo: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  espia: { position: 'absolute', right: 0, overflow: 'hidden' },
  cartaoCaixa: { position: 'absolute', left: 0, right: 0, marginHorizontal: 'auto', width: '100%', maxWidth: 420, paddingHorizontal: 22, paddingTop: 23, alignItems: 'center' },
  cartao: { alignSelf: 'stretch', backgroundColor: 'rgba(24,24,24,0.94)', paddingTop: 38, paddingHorizontal: 16, paddingBottom: 16 },
  medalhao: { position: 'absolute', top: 0, width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  troca: { position: 'absolute', left: 0, right: 0, marginHorizontal: 'auto', width: '100%', maxWidth: 420, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 10 },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: PALCO.barra, alignItems: 'center' },
  barraMiolo: { flexDirection: 'row', width: '100%', maxWidth: 480, height: BARRA },
  itemBarra: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  traco: { position: 'absolute', bottom: 11, width: 16, height: 3, borderRadius: 2, backgroundColor: '#4ade80' },
  peca: { alignItems: 'center', backgroundColor: PALCO.cartao, paddingTop: 10, borderWidth: 1, borderColor: 'transparent' },
  pecaVestida: { borderColor: '#4ade80' },
  pecaNome: { paddingHorizontal: 6, paddingTop: 6, paddingBottom: 10, alignSelf: 'stretch' },
  ok: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: VERDE.botao },
  pilula: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 22, paddingLeft: 12, paddingRight: 16, backgroundColor: PALCO.cartao },
  quantos: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: '#444444' },
  filtros: { position: 'absolute', left: 0, right: 0, flexGrow: 0 },
  fimGrade: { alignSelf: 'center', width: '100%', maxWidth: 420, paddingHorizontal: 22, paddingTop: 22, gap: 14 },
  nada: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 420, justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 28 },
  busca: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingLeft: 14, paddingRight: 6, borderWidth: 1, borderColor: PALCO.linha, backgroundColor: PALCO.fundo, maxWidth: 420 },
  buscaTexto: { flex: 1, minWidth: 0, height: 42, color: CORES.texto, fontFamily: FONTE['300'], fontSize: 16, padding: 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  folha: { position: 'absolute', backgroundColor: PALCO.fundo },
  alca: { height: 26, alignItems: 'center', justifyContent: 'center' },
  alcaTraco: { width: 56, height: 4, borderRadius: 2, backgroundColor: '#5a5a5a' },
  contagem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 6 },
  partes: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 6 },
  parte: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  rodape: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 26 },
  recado: { backgroundColor: PALCO.fundo, paddingTop: 10, paddingBottom: 12, marginHorizontal: -20, paddingHorizontal: 24 },
  vazio: { alignItems: 'center', gap: 6, paddingTop: 22, paddingHorizontal: 20 },
});
