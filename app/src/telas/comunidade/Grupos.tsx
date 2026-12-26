/* Aba Clubes da Comunidade. Desde 2026-12-26 (pedido do dono, inspirada num app de reservar quadras, nas cores do RONDO): o clube
   escolhido ocupa o alto da tela com a foto dele (HeroClube), embaixo quem está dentro e as ações e, no painel "Escolha um clube",
   os SEUS clubes primeiro e depois os populares, em blocos: tocar num bloco troca o clube do alto, e o botão grande entra nele (ou
   publica, para quem já está). O último bloco cria um clube. A lupa abre a busca, com os achados em linhas; o filtro escolhe entre
   todos e só os seus. Sem nenhum clube, a mesma tela vira a escolha do tipo do primeiro. No fim, entrar com o código de convite.
   Tudo vem do servidor (GET /clubes, com `meus` e `populares`). */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { entrarNoClube, entrarPorCodigo, lerMembros, listarClubes } from '../../api/social';
import type { CategoriaClube, Clube, Pessoa } from '../../api/social';
import { BotaoLargo } from '../../componentes/BotaoLargo';
import { useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { fmt } from '../../lib/datas';
import { categoria, CATEGORIAS } from '../../lib/grupos';
import { cores, FONTE, estilos } from '../../tema';
import { TituloSecao } from './Blocos';
import { Capa } from './Capa';
import { convidarParaClube } from './convite';
import { HeroClube, LinhaMembros, PilulaAcao } from './HeroClube';
import { MembrosClube } from './MembrosClube';
import { Legenda, PainelEscolha, type Bloco } from './PainelEscolha';
import { usePessoas, VazioPasta } from './Pastas';
import { normalizar } from './util';

export type FiltroPastas = 'todos' | 'meus';

const quantos = (n: number) => `${fmt(n)} ${n === 1 ? 'membro' : 'membros'}`;

type Props = {
  topo: (sobreFoto: boolean) => React.ReactNode;   // a linha do alto (os botões e a sua foto), por cima da capa ou na tela
  aoAbrir: (id: number) => void;
  aoCriar: (cat?: CategoriaClube) => void;
  aoPublicar: (id: number) => void;
  aoAbrirPerfil: (p: Pessoa) => void;
  buscando: boolean;
  filtro: FiltroPastas;
};

export function Grupos({ topo, aoAbrir, aoCriar, aoPublicar, aoAbrirPerfil, buscando, filtro }: Props) {
  const { atualizarSocial } = useLoja();
  const avisar = useAviso();
  const [busca, setBusca] = useState('');
  const [q, setQ] = useState('');
  const [codigo, setCodigo] = useState('');
  const [comCodigo, setComCodigo] = useState(false);   // entrando pelo código
  const [entrando, setEntrando] = useState<number | null>(null);   // o clube em que a pessoa está entrando agora
  const [escolhido, setEscolhido] = useState<number | null>(null);

  useEffect(() => { const t = setTimeout(() => setQ(busca.trim()), 300); return () => clearTimeout(t); }, [busca]);
  useEffect(() => { if (!buscando) setBusca(''); }, [buscando]);   // fechar a lupa limpa a busca
  const meus = useLista((cursor) => listarClubes({ meus: true, antes: cursor }), []);
  const populares = useLista(() => listarClubes({ populares: true }), []);
  const achados = useLista((cursor) => listarClubes({ q, antes: cursor }), [q], !!q);

  /* os seus primeiro, depois os populares que ainda não são seus; no filtro "meus", só os seus */
  const lista = filtro === 'meus' ? meus.itens : [...meus.itens, ...populares.itens.filter((g) => !meus.itens.some((m) => m.id === g.id))];
  const semNada = !meus.itens.length && !populares.itens.length;
  const erro = semNada ? meus.erro || populares.erro : '';
  /* antes da primeira resposta é "carregando", e não "vazio"; depois dela, uma atualização por trás não mexe na tela */
  const [pronta, setPronta] = useState(false);
  const pediu = useRef(false);
  useEffect(() => {
    if (meus.carregando || populares.carregando) pediu.current = true;
    else if (pediu.current) setPronta(true);
  }, [meus.carregando, populares.carregando]);
  const carregando = semNada && !erro && !pronta;
  /* o que a busca acha: os do servidor e, junto, os já carregados aqui cujo nome bate sem acento ("forca" acha "Força Total") */
  const qn = normalizar(q);
  const resultados = q ? [...achados.itens, ...lista.filter((g) => normalizar(g.nome).includes(qn) && !achados.itens.some((a) => a.id === g.id))] : [];

  const entrar = async (g: Clube) => {
    if (entrando !== null) return;
    setEntrando(g.id);
    try {
      await entrarNoClube(g.id);
      setEscolhido(g.id);
      void atualizarSocial(true);
      avisar(`Você entrou em ${g.nome}.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.');
    } finally {
      setEntrando(null);
    }
  };

  const usarCodigo = async () => {
    const c = codigo.trim().toUpperCase();
    if (c.length !== 6 || comCodigo) { if (c) avisar('O código de convite tem 6 letras e números.'); return; }
    setComCodigo(true);
    try {
      const g = await entrarPorCodigo(c);
      setCodigo('');
      void atualizarSocial(true);
      avisar(`Você entrou em ${g.nome}.`);
      aoAbrir(g.id);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.');
    } finally {
      setComCodigo(false);
    }
  };

  /* buscando: a linha do alto sai de cima da foto, e embaixo dela vêm o campo e os achados */
  if (buscando) {
    return (
      <View>
        {topo(false)}
        <View style={[st.caixa, { marginTop: 16 }]}>
          <Icone nome="busca" tamanho={19} cor={cores.texto3} />
          <TextInput
            value={busca} onChangeText={setBusca} placeholder="Buscar clubes" placeholderTextColor={cores.placeholder} selectionColor={cores.destaque}
            accessibilityLabel="Buscar clubes" autoCapitalize="none" autoCorrect={false} autoFocus style={st.campo}
          />
          {busca ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Limpar a busca" onPress={() => setBusca('')} hitSlop={8} style={{ padding: 6 }}>
              <Icone nome="fechar" tamanho={17} cor={cores.texto2} />
            </Pressable>
          ) : null}
        </View>
        {!q ? (
          lista.length ? <View style={{ marginTop: 16, gap: 10 }}>{lista.map((g) => <LinhaClube key={g.id} g={g} ocupado={entrando === g.id} aoAbrir={() => aoAbrir(g.id)} aoEntrar={() => void entrar(g)} />)}</View> : null
        ) : resultados.length ? (
          <View style={{ marginTop: 16, gap: 10 }}>
            {resultados.map((g) => <LinhaClube key={g.id} g={g} ocupado={entrando === g.id} aoAbrir={() => aoAbrir(g.id)} aoEntrar={() => void entrar(g)} />)}
            {achados.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais clubes" aoPressionar={achados.maisItens} carregando={achados.carregando} style={{ marginTop: 8, alignSelf: 'center' }} /> : null}
          </View>
        ) : achados.carregando ? (
          <T tam={14} cor={cores.texto2} centro style={{ marginTop: 24 }}>Buscando...</T>
        ) : (
          <VazioPasta titulo={`Nenhum clube com “${q}”`} frase="Tente outra palavra, ou crie o clube que está faltando." acao="Criar clube" aoAcao={() => aoCriar()} />
        )}
      </View>
    );
  }

  const atual = lista.find((g) => g.id === escolhido) ?? lista[0];
  return (
    <View>
      {atual ? (
        <ClubeEscolhido
          g={atual} lista={lista} topo={topo(true)} ocupado={entrando === atual.id} aoEscolher={setEscolhido}
          aoAbrir={() => aoAbrir(atual.id)} aoEntrar={() => void entrar(atual)} aoPublicar={() => aoPublicar(atual.id)} aoCriar={() => aoCriar()} aoAbrirPerfil={aoAbrirPerfil}
          mais={meus.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais dos meus" aoPressionar={meus.maisItens} carregando={meus.carregando} style={{ marginTop: 12, alignSelf: 'center' }} /> : null}
        />
      ) : carregando ? (
        <>
          <HeroClube cor={0} titulo="Clubes" topo={topo(true)} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 28 }}>
            <ActivityIndicator size="small" color={cores.texto} />
            <T tam={14} cor={cores.texto2}>Carregando os clubes...</T>
          </View>
        </>
      ) : erro ? (
        <>
          {topo(false)}
          <Cartao style={{ marginTop: 18 }}>
            <T tam={15}>{erro}</T>
            <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={() => { meus.recarregar(); populares.recarregar(); }} style={{ marginTop: 12 }} />
          </Cartao>
        </>
      ) : <PrimeiroClube topo={topo(true)} semOsMeus={filtro === 'meus' && !semNada} aoCriar={aoCriar} />}

      {/* clube privado: só com o código que o dono compartilha */}
      <TituloSecao>Tem um código de convite?</TituloSecao>
      <View style={st.caixa}>
        <Icone nome="cadeado" tamanho={18} cor={cores.texto3} />
        <TextInput
          value={codigo} onChangeText={(v) => setCodigo(v.toUpperCase())} placeholder="Código de 6 letras" placeholderTextColor={cores.placeholder} selectionColor={cores.destaque}
          accessibilityLabel="Código de convite de um clube" autoCapitalize="characters" autoCorrect={false} maxLength={6} returnKeyType="go" onSubmitEditing={usarCodigo} style={st.campo}
        />
        <Pressable
          accessibilityRole="button" accessibilityLabel="Entrar no clube com o código"
          accessibilityState={{ disabled: codigo.trim().length !== 6 || comCodigo, busy: comCodigo }}
          disabled={codigo.trim().length !== 6 || comCodigo} onPress={usarCodigo} hitSlop={6}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.entrar, (pressed || hovered) && st.entrarSobre, codigo.trim().length !== 6 && { opacity: 0.5 }]}
        >
          {comCodigo ? <ActivityIndicator size="small" color={cores.texto} /> : <T tam={13} peso="500">Entrar</T>}
        </Pressable>
      </View>
    </View>
  );
}

/* o clube do alto, quem está nele e o painel para trocar de clube */
function ClubeEscolhido({ g, lista, topo, ocupado, mais, aoEscolher, aoAbrir, aoEntrar, aoPublicar, aoCriar, aoAbrirPerfil }: {
  g: Clube; lista: Clube[]; topo: React.ReactNode; ocupado: boolean; mais: React.ReactNode; aoEscolher: (id: number) => void;
  aoAbrir: () => void; aoEntrar: () => void; aoPublicar: () => void; aoCriar: () => void; aoAbrirPerfil: (p: Pessoa) => void;
}) {
  const avisar = useAviso();
  const [vendoMembros, setVendoMembros] = useState(false);
  const pessoas = usePessoas(() => lerMembros(g.id), `${g.id}-${g.membros}`, 4);
  const cat = categoria(g.categoria);
  const resto = g.membros - pessoas.length;
  const blocos: Bloco[] = [
    ...lista.map((c) => ({
      chave: `c${c.id}`, nome: c.nome, icone: c.privado ? 'cadeado' as const : categoria(c.categoria).icone, foto: c.foto, seu: c.meu, escolhido: c.id === g.id,
      rotulo: c.proprio ? 'Seu clube' : c.meu ? 'Membro' : quantos(c.membros), aoPressionar: () => aoEscolher(c.id),
    })),
    { chave: 'criar', nome: 'Criar clube', icone: 'mais' as const, tracejado: true, aoPressionar: aoCriar },
  ];
  return (
    <>
      <HeroClube
        foto={g.foto} cor={g.cor} titulo={g.nome} etiqueta={{ icone: cat.icone, texto: cat.nome }} topo={topo}
        pilulas={[
          { icone: g.privado ? 'cadeado' : 'grupo', texto: g.privado ? 'Privado' : 'Público' },
          { icone: 'compartilhar', texto: 'Convidar', rotulo: `Convidar para ${g.nome}`, aoPressionar: () => { void convidarParaClube(g, avisar); } },
        ]}
      />
      <LinhaMembros
        pessoas={pessoas} total={g.membros}
        sub={resto > 0 && pessoas.length ? `+${fmt(resto)} ${resto === 1 ? 'pessoa' : 'pessoas'}` : g.proprio ? 'Você é o dono' : g.meu ? 'Você está nele' : 'Treinando junto'}
        acoes={(
          <>
            <PilulaAcao icone="social" titulo="Ver membros" aoPressionar={() => setVendoMembros(true)} />
            <PilulaAcao verde diagonal icone="setaDireita" titulo="Abrir o clube" aoPressionar={aoAbrir} />
          </>
        )}
      />
      <PainelEscolha
        icone="grade" titulo="Escolha um clube" legenda={lista.some((c) => c.meu) ? <Legenda itens={[{ cor: '#22c55e', texto: 'Seus' }]} /> : null}
        blocos={blocos} depois={mais}
        resumo={{ cima: g.nome, baixo: g.proprio ? 'Seu clube' : g.meu ? 'Membro' : 'Grátis' }}
        botao={g.meu ? <BotaoLargo icone="imagem" titulo="Publicar" aoPressionar={aoPublicar} /> : <BotaoLargo titulo="Entrar no clube" carregando={ocupado} aoPressionar={aoEntrar} />}
        nota={g.meu ? 'O que você publica aqui aparece para todos os membros do clube.' : 'Ao entrar, você vê e publica treinos, refeições e fotos com os membros. Dá para sair quando quiser.'}
      />
      <MembrosClube clube={g} aberta={vendoMembros} aoFechar={() => setVendoMembros(false)} aoAbrirPerfil={aoAbrirPerfil} />
    </>
  );
}

/* sem clubes: a mesma tela, escolhendo o tipo do primeiro */
function PrimeiroClube({ topo, semOsMeus, aoCriar }: { topo: React.ReactNode; semOsMeus: boolean; aoCriar: (cat: CategoriaClube) => void }) {
  const [cat, setCat] = useState<CategoriaClube>('treino');
  return (
    <>
      <HeroClube
        altura={320} cor={0} topo={topo} titulo={semOsMeus ? 'Você ainda não está em um clube' : 'Tudo começa com um clube'} etiqueta={{ icone: 'grupo', texto: 'Comunidade' }}
        pilulas={[{ icone: 'convidar', texto: 'Chame quem treina com você' }]}
      />
      <PainelEscolha
        icone="grupo" titulo="Que tipo de clube?"
        blocos={CATEGORIAS.map((c) => ({ chave: c.id, nome: c.nome, icone: c.icone, escolhido: c.id === cat, aoPressionar: () => setCat(c.id) }))}
        resumo={{ cima: `Clube de ${cat === 'outro' ? 'outro tipo' : categoria(cat).nome.toLowerCase()}`, baixo: 'Grátis' }}
        botao={<BotaoLargo titulo={semOsMeus ? 'Criar o meu' : 'Criar clube'} icone="mais" aoPressionar={() => aoCriar(cat)} />}
        nota={semOsMeus ? 'Para ver os clubes da comunidade, troque o filtro para “Mostrar todos”.' : 'Quem cria já entra no clube e pode convidar quem quiser.'}
      />
    </>
  );
}

/* um clube em linha, na busca: tocar abre a página dele */
function LinhaClube({ g, ocupado, aoAbrir, aoEntrar }: { g: Clube; ocupado: boolean; aoAbrir: () => void; aoEntrar: () => void }) {
  return (
    <View style={st.achado}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${g.nome}`} onPress={aoAbrir} style={({ pressed }) => [st.achadoToque, pressed && { opacity: 0.75 }]}>
        <View style={{ width: 54 }}><Capa cor={g.cor} cat={g.categoria} foto={g.foto} altura={54} raio={17} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T tam={15.5} peso="500" linhas={1}>{g.nome}</T>
          <T tam={12.5} cor={cores.texto2} linhas={1} style={{ marginTop: 1 }}>{categoria(g.categoria).nome}{g.privado ? ', privado' : ''} · {quantos(g.membros)}</T>
        </View>
      </Pressable>
      {g.meu ? <Botao pequeno tipo="fantasma" titulo="Abrir" aoPressionar={aoAbrir} style={{ alignSelf: 'center' }} /> : <Botao pequeno titulo="Entrar" carregando={ocupado} aoPressionar={aoEntrar} style={{ alignSelf: 'center' }} />}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  caixa: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 16, paddingRight: 8, borderRadius: 26, borderWidth: 1, borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.045)` },
  campo: { flex: 1, minWidth: 0, height: 50,   /* minWidth 0: no Safari do iPhone o campo encolhe e o botão Entrar cabe dentro da caixa */ color: cores.texto, fontSize: 16, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  entrar: { height: 36, paddingHorizontal: 15, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: `rgba(${cores.tinta},0.09)`, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.18)` },
  entrarSobre: { backgroundColor: `rgba(${cores.tinta},0.16)` },
  achado: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingRight: 14, borderRadius: 26, backgroundColor: cores.cartao, borderWidth: 1, borderColor: cores.linha },
  achadoToque: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
}));
