/* Aba Desafios da Comunidade. Nenhum desafio vem pronto: quem cria são as pessoas (pedido do dono). Desde 2026-12-21 no desenho
   de coleções (pedido do dono, com referência): cada desafio é uma pasta de fotos (Pastas.tsx), primeiro os que estão ROLANDO
   AGORA e depois os que vêm EM BREVE, com a frase do momento ("Faltam 5 dias", "Começa amanhã") no selo da capa. A lupa busca
   pelo nome e o filtro mostra só os seus. Tocar num desafio abre os detalhes (DesafioDetalhe). O ranking virou a terceira
   seção da pílula do pé da tela. */
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { entrarNoDesafio, lerParticipantes, listarDesafios } from '../../api/social';
import type { Desafio } from '../../api/social';
import { useAviso } from '../../componentes/Estrutura';
import { Icone } from '../../componentes/Icone';
import { Botao, Cartao, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { frase } from '../../lib/desafios';
import { cores, estilos, FONTE } from '../../tema';
import type { FiltroPastas } from './Grupos';
import { CartaoPasta, usePessoas, VazioPasta } from './Pastas';
import { normalizar } from './util';
import { CriarDesafio } from './CriarDesafio';
import { DesafioDetalhe } from './DesafioDetalhe';

/* `criando`/`aoCriando`: a folha de criar fica com a tela de fora, para o + do pé da tela também abrir ela */
export function Desafios({ criando, aoCriando, buscando, filtro }: { criando: boolean; aoCriando: (v: boolean) => void; buscando: boolean; filtro: FiltroPastas }) {
  const { versaoSocial } = useLoja();
  const avisar = useAviso();
  const [itens, setItens] = useState<Desafio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState<Desafio | null>(null);
  const [busca, setBusca] = useState('');
  useEffect(() => { if (!buscando) setBusca(''); }, [buscando]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const r = await listarDesafios('ativos');
      setItens(r.itens);
      setErro('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar os desafios.');
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => { void carregar(); }, [carregar, versaoSocial]);

  /* troca um desafio na lista (depois de entrar, sair ou da contagem zerar), sem recarregar tudo */
  const trocar = (d: Desafio) => {
    setItens((l) => l.map((x) => (x.id === d.id ? d : x)));
    setAberto((a) => (a && a.id === d.id ? d : a));
  };
  const entrar = async (d: Desafio) => {
    try {
      trocar(await entrarNoDesafio(d.id));
      avisar('Você está no desafio. Bora!');
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível entrar agora.');
    }
  };

  /* rolando antes dos que vêm em breve; a busca é pelo nome, no aparelho (a lista dos ativos já veio inteira) */
  const q = normalizar(busca);
  const visiveis = itens
    .filter((d) => (filtro === 'meus' ? d.meu : true) && (!q || normalizar(d.titulo).includes(q)))
    .sort((a, b) => Number(a.situacao !== 'em_andamento') - Number(b.situacao !== 'em_andamento'));

  return (
    <View>
      {buscando ? (
        <View style={st.caixa}>
          <Icone nome="busca" tamanho={19} cor={cores.texto3} />
          <TextInput
            value={busca} onChangeText={setBusca} placeholder="Buscar desafios" placeholderTextColor={cores.placeholder} selectionColor={cores.destaque}
            accessibilityLabel="Buscar desafios" autoCapitalize="none" autoCorrect={false} autoFocus style={st.campo}
          />
        </View>
      ) : null}

      {visiveis.length ? (
        visiveis.map((d) => <PastaDesafio key={d.id} d={d} aoAbrir={() => setAberto(d)} aoEntrar={() => entrar(d)} />)
      ) : erro ? (
        <Cartao style={{ marginTop: 22 }}>
          <T tam={15}>{erro}</T>
          <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={carregar} style={{ marginTop: 12 }} />
        </Cartao>
      ) : carregando ? (
        <T tam={14} cor={cores.texto2} style={{ marginTop: 40, textAlign: 'center' }}>Carregando os desafios...</T>
      ) : q ? (
        <VazioPasta titulo={`Nenhum desafio com “${busca.trim()}”`} frase="Tente outra palavra, ou crie o desafio que está faltando." acao="Criar desafio" aoAcao={() => aoCriando(true)} />
      ) : filtro === 'meus' && itens.length ? (
        <VazioPasta titulo="Você ainda não está em um desafio" frase="Entre em um desafio da comunidade, ou crie o seu." acao="Criar o seu desafio" aoAcao={() => aoCriando(true)} />
      ) : (
        <VazioPasta titulo="Tudo começa com um desafio" frase="Escolha a meta, o dia de começar e chame a galera." acao="Criar o seu primeiro desafio" aoAcao={() => aoCriando(true)} />
      )}

      <CriarDesafio aberto={criando} aoFechar={() => aoCriando(false)} aoCriar={(d) => { aoCriando(false); setItens((l) => [d, ...l.filter((x) => x.id !== d.id)]); setAberto(d); }} />
      <DesafioDetalhe
        desafio={aberto} aoFechar={() => setAberto(null)} aoMudar={trocar}
        aoApagar={(id) => { setAberto(null); setItens((l) => l.filter((x) => x.id !== id)); }}
      />
    </View>
  );
}

/* "15 dez": curto, para caber na linha da pasta junto com as pessoas (o ano e o dia do desafio ficam nos detalhes) */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaMes = (s: string): string => { const [, m, dd] = s.split('-').map(Number); return `${dd} ${MESES[m - 1]}`; };

/* um desafio como pasta: a capa e as fotos de quem participa, o título, o período e os rostinhos; no selo, a frase do momento */
function PastaDesafio({ d, aoAbrir, aoEntrar }: { d: Desafio; aoAbrir: () => void; aoEntrar: () => void }) {
  const gente = usePessoas(() => lerParticipantes(d.id), `${d.id}-${d.participantes}`);
  const fotos = [{ uri: d.foto, cor: d.cor }, ...gente.filter((x) => x.foto).slice(0, 2).map((x) => ({ uri: x.foto ?? null, cor: d.cor + 1 }))];
  return (
    <CartaoPasta
      p={{ chave: `d${d.id}`, titulo: d.titulo, quantos: d.participantes, fotos, pessoas: gente, dentro: d.meu, linha: `${diaMes(d.inicio)} – ${diaMes(d.fim)}`, selo: frase(d) }}
      aoAbrir={aoAbrir} aoEntrar={aoEntrar}
    />
  );
}

const st = estilos(() => StyleSheet.create({
  caixa: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, marginTop: 10, paddingHorizontal: 16, borderRadius: 25, borderWidth: 1, borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.045)` },
  campo: { flex: 1, minWidth: 0, height: 50, color: cores.texto, fontSize: 15, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
}));
