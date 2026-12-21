/* Aba Clubes da Comunidade. Desde 2026-12-21 no desenho de coleções (pedido do dono, com referência): cada clube é uma pasta de
   fotos (Pastas.tsx), um embaixo do outro; primeiro os SEUS clubes, depois os populares. A lupa do alto abre a busca e o filtro
   escolhe entre todos e só os seus. Sem clubes, a tela vazia com as fotos empilhadas e o botão de criar o primeiro. No fim,
   entrar com o código de convite. Tudo vem do servidor (GET /clubes, com `meus` e `populares`). */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { entrarNoClube, entrarPorCodigo, lerMembros, listarClubes, sairDoClube } from '../../api/social';
import type { Clube } from '../../api/social';
import { useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { categoria } from '../../lib/grupos';
import { cores, FONTE, estilos } from '../../tema';
import { TituloSecao } from './Blocos';
import { CartaoPasta, usePessoas, VazioPasta } from './Pastas';
import { ConfirmarSaida } from './ConfirmarSaida';
import { normalizar } from './util';

export type FiltroPastas = 'todos' | 'meus';

export function Grupos({ aoAbrir, aoCriar, buscando, filtro }: { aoAbrir: (id: number) => void; aoCriar: () => void; buscando: boolean; filtro: FiltroPastas }) {
  const { atualizarSocial } = useLoja();
  const avisar = useAviso();
  const [busca, setBusca] = useState('');
  const [q, setQ] = useState('');
  const [codigo, setCodigo] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [saindo, setSaindo] = useState<Clube | null>(null);   // o clube de que a pessoa quer sair, esperando a confirmação

  useEffect(() => { const t = setTimeout(() => setQ(busca.trim()), 300); return () => clearTimeout(t); }, [busca]);
  useEffect(() => { if (!buscando) setBusca(''); }, [buscando]);   // fechar a lupa limpa a busca
  const meus = useLista((cursor) => listarClubes({ meus: true, antes: cursor }), []);
  const populares = useLista(() => listarClubes({ populares: true }), []);
  const achados = useLista((cursor) => listarClubes({ q, antes: cursor }), [q], !!q);

  /* os seus primeiro, depois os populares que ainda não são seus; no filtro "meus", só os seus */
  const lista = filtro === 'meus' ? meus.itens : [...meus.itens, ...populares.itens.filter((g) => !meus.itens.some((m) => m.id === g.id))];
  const carregando = (meus.carregando || populares.carregando) && !meus.itens.length && !populares.itens.length;
  const erro = !meus.itens.length && !populares.itens.length ? meus.erro || populares.erro : '';
  const nada = !carregando && !erro && !meus.itens.length && !populares.itens.length;
  /* o que a busca acha: os do servidor e, junto, os já carregados aqui cujo nome bate sem acento ("forca" acha "Força Total") */
  const qn = normalizar(q);
  const resultados = q ? [...achados.itens, ...lista.filter((g) => normalizar(g.nome).includes(qn) && !achados.itens.some((a) => a.id === g.id))] : [];

  const entrar = async (g: Clube) => {
    try {
      await entrarNoClube(g.id);
      void atualizarSocial(true);
      avisar(`Você entrou em ${g.nome}.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.');
    }
  };

  const sair = async (g: Clube) => {
    try {
      await sairDoClube(g.id);
      void atualizarSocial(true);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível sair agora.');
    }
  };

  const usarCodigo = async () => {
    const c = codigo.trim().toUpperCase();
    if (c.length !== 6 || entrando) { if (c) avisar('O código de convite tem 6 letras e números.'); return; }
    setEntrando(true);
    try {
      const g = await entrarPorCodigo(c);
      setCodigo('');
      void atualizarSocial(true);
      avisar(`Você entrou em ${g.nome}.`);
      aoAbrir(g.id);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.');
    } finally {
      setEntrando(false);
    }
  };

  const alternar = (g: Clube) => (g.meu ? setSaindo(g) : void entrar(g));

  return (
    <View>
      {buscando ? (
        <View style={[st.caixa, { marginTop: 10 }]}>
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
      ) : null}

      {q ? (
        /* buscando: só os resultados */
        resultados.length ? (
          <View>
            {resultados.map((g) => <PastaClube key={g.id} g={g} aoAbrir={() => aoAbrir(g.id)} aoEntrar={() => alternar(g)} />)}
            {achados.temMais ? <Botao pequeno tipo="discreto" titulo="Ver mais clubes" aoPressionar={achados.maisItens} carregando={achados.carregando} style={{ marginTop: 18 }} /> : null}
          </View>
        ) : achados.carregando ? (
          <T tam={14} cor={cores.texto2} style={{ marginTop: 22, textAlign: 'center' }}>Buscando...</T>
        ) : (
          <VazioPasta titulo={`Nenhum clube com “${q}”`} frase="Tente outra palavra, ou crie o clube que está faltando." acao="Criar clube" aoAcao={aoCriar} />
        )
      ) : lista.length ? (
        <View>
          {lista.map((g) => <PastaClube key={g.id} g={g} aoAbrir={() => aoAbrir(g.id)} aoEntrar={() => alternar(g)} />)}
          {(filtro === 'meus' ? meus.temMais : false) ? <Botao pequeno tipo="discreto" titulo="Ver mais dos meus" aoPressionar={meus.maisItens} carregando={meus.carregando} style={{ marginTop: 18 }} /> : null}
        </View>
      ) : carregando ? (
        <T tam={14} cor={cores.texto2} style={{ marginTop: 40, textAlign: 'center' }}>Carregando os clubes...</T>
      ) : erro ? (
        <Cartao style={{ marginTop: 22 }}>
          <T tam={15}>{erro}</T>
          <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={() => { meus.recarregar(); populares.recarregar(); }} style={{ marginTop: 12 }} />
        </Cartao>
      ) : filtro === 'meus' && !nada ? (
        <VazioPasta titulo="Você ainda não está em um clube" frase="Entre em um dos clubes da comunidade, ou crie o seu." acao="Criar o seu clube" aoAcao={aoCriar} />
      ) : (
        <VazioPasta titulo="Tudo começa com um clube" frase="Crie um para treinar junto com quem você conhece." acao="Criar o seu primeiro clube" aoAcao={aoCriar} />
      )}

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
          accessibilityState={{ disabled: codigo.trim().length !== 6 || entrando, busy: entrando }}
          disabled={codigo.trim().length !== 6 || entrando} onPress={usarCodigo} hitSlop={6}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.entrar, (pressed || hovered) && st.entrarSobre, codigo.trim().length !== 6 && { opacity: 0.5 }]}
        >
          {entrando ? <ActivityIndicator size="small" color={cores.texto} /> : <T tam={13} peso="500">Entrar</T>}
        </Pressable>
      </View>

      <ConfirmarSaida
        aberto={saindo !== null} nome={saindo?.nome ?? ''} aoFechar={() => setSaindo(null)}
        aoConfirmar={() => { if (saindo) void sair(saindo); setSaindo(null); }}
      />
    </View>
  );
}

/* um clube como pasta: a capa e as fotos de quem está dentro, o nome, a categoria e os rostinhos */
function PastaClube({ g, aoAbrir, aoEntrar }: { g: Clube; aoAbrir: () => void; aoEntrar: () => void }) {
  const pessoas = usePessoas(() => lerMembros(g.id), `${g.id}-${g.membros}`);
  const fotos = [{ uri: g.foto, cor: g.cor }, ...pessoas.filter((x) => x.foto).slice(0, 2).map((x) => ({ uri: x.foto ?? null, cor: g.cor + 1 }))];
  return (
    <CartaoPasta
      p={{
        chave: `c${g.id}`, titulo: g.nome, quantos: g.membros, fotos, pessoas, dentro: g.meu,
        linha: `${categoria(g.categoria).nome}${g.privado ? ' · Privado' : ''}`,
        selo: g.proprio ? 'Seu clube' : g.meu ? 'Você está' : null,
      }}
      aoAbrir={aoAbrir} aoEntrar={aoEntrar}
    />
  );
}

const st = estilos(() => StyleSheet.create({
  caixa: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingLeft: 16, paddingRight: 8, borderRadius: 25, borderWidth: 1, borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.045)` },
  campo: { flex: 1, minWidth: 0, height: 50,   /* minWidth 0: no Safari do iPhone o campo encolhe e o botão Entrar cabe dentro da caixa */ color: cores.texto, fontSize: 15, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  entrar: { height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: `rgba(${cores.tinta},0.09)`, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.18)` },
  entrarSobre: { backgroundColor: `rgba(${cores.tinta},0.16)` },
}));
