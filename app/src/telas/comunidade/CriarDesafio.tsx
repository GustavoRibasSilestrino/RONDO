/* Criar desafio (desde 2026-11-26): título, descrição, a meta (o que conta para cumprir), o dia de começar, quantos dias dura e a
   cor da capa, com a prévia da capa no topo. Quem cria já participa. O dia de começar vem por atalhos (hoje, amanhã, segunda,
   dia 1º) ou pelas setas, um dia por vez; a duração, por atalhos (7, 14, 21 ou 30 dias) ou pelas setas.
   Desde 2026-12-04 (pedido do dono: "menos cara de IA, um fundo mais bonito"): a janela tem o fundo em destaque (Janela,
   `destaque`: um brilho verde no alto, sem paisagem) e a prévia do desafio logo no início (as peças ficam em Formulario.tsx). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { criarDesafio } from '../../api/social';
import type { Desafio } from '../../api/social';
import { CampoFlutuante } from '../../componentes/CampoFlutuante';
import { useAviso } from '../../componentes/Estrutura';
import { Janela } from '../../componentes/Janela';
import { Icone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { doIso, iso, somarDias } from '../../lib/datas';
import { atalhosInicio, diaCurto, DURACOES, periodo } from '../../lib/desafios';
import { cores, estilos } from '../../tema';
import { BotaoCriar, Cores, FotoCapa, Pilula, Pilulas, Previa, Rotulo, useFotoCapa } from './Formulario';

const MAX_DIAS = 366;
const MAX_ANTECEDENCIA = 365;

export function CriarDesafio({ aberto, aoFechar, aoCriar }: { aberto: boolean; aoFechar: () => void; aoCriar: (d: Desafio) => void }) {
  const { atualizarSocial } = useLoja();
  const avisar = useAviso();
  const atalhos = atalhosInicio();
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [meta, setMeta] = useState('');
  const [inicio, setInicio] = useState(atalhos[1].dia);   // amanhã: dá tempo de chamar a galera
  const [dias, setDias] = useState(30);
  const [cor, setCor] = useState(0);
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const fotoCapa = useFotoCapa();

  const hoje = iso();
  const fim = iso(somarDias(doIso(inicio), dias - 1));
  const tituloLimpo = titulo.trim();
  const erroTitulo = tentou && tituloLimpo.length < 3 ? 'Dê um nome com pelo menos 3 letras.' : '';

  const moverInicio = (n: number) => {
    const novo = iso(somarDias(doIso(inicio), n));
    if (novo < hoje || novo > iso(somarDias(new Date(), MAX_ANTECEDENCIA))) return;
    setInicio(novo);
  };

  const criar = async () => {
    setTentou(true);
    if (tituloLimpo.length < 3 || enviando) return;
    setEnviando(true);
    try {
      const foto = await fotoCapa.enviar();   // a foto só sobe agora, na hora de criar
      const d = await criarDesafio({ titulo: tituloLimpo, descricao: descricao.trim(), meta: meta.trim() || undefined, inicio, fim, cor, foto });
      fotoCapa.limpar();
      void atualizarSocial(true);
      setTitulo(''); setDescricao(''); setMeta(''); setInicio(atalhosInicio()[1].dia); setDias(30); setCor(0); setTentou(false);
      aoCriar(d);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível criar o desafio agora.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Janela aberta={aberto} aoFechar={aoFechar} titulo="Criar desafio" subtitulo="Chame a galera para um tempo de treino junto." destaque>
      <Previa cor={cor} icone="trofeu" foto={fotoCapa.uri} nome={tituloLimpo} vazio="Nome do desafio" resumo={`${periodo(inicio, fim)} · ${dias} ${dias === 1 ? 'dia' : 'dias'}`} />

      <View style={{ gap: 12 }}>
        <CampoFlutuante rotulo="Nome do desafio" icone="trofeu" value={titulo} onChangeText={setTitulo} maxLength={60} erro={erroTitulo} returnKeyType="next" />
        <CampoFlutuante rotulo="Meta (opcional): o que conta para cumprir" value={meta} onChangeText={setMeta} maxLength={80} returnKeyType="next" />
        <CampoFlutuante rotulo="Descrição (opcional)" value={descricao} onChangeText={setDescricao} maxLength={200} multiline />
      </View>

      <Rotulo>Começa</Rotulo>
      <Pilulas linha>
        {atalhos.map((a) => <Pilula key={a.nome} larga ativo={a.dia === inicio} aoPressionar={() => setInicio(a.dia)}>{a.nome}</Pilula>)}
      </Pilulas>
      <Seletor
        texto={inicio === hoje ? `Hoje, ${diaCurto(inicio)}` : diaCurto(inicio)} rotulo="dia de começar"
        aoMenos={() => moverInicio(-1)} aoMais={() => moverInicio(1)} podeMenos={inicio > hoje}
      />

      <Rotulo>Dura</Rotulo>
      <Pilulas linha>
        {DURACOES.map((n) => <Pilula key={n} larga ativo={n === dias} aoPressionar={() => setDias(n)}>{`${n} dias`}</Pilula>)}
      </Pilulas>
      <Seletor
        texto={`${dias} ${dias === 1 ? 'dia' : 'dias'}`} rotulo="duração"
        aoMenos={() => setDias((n) => Math.max(1, n - 1))} aoMais={() => setDias((n) => Math.min(MAX_DIAS, n + 1))} podeMenos={dias > 1}
      />

      <Rotulo>Foto de capa</Rotulo>
      <FotoCapa uri={fotoCapa.uri} cor={cor} icone="trofeu" aoEscolher={fotoCapa.escolher} aoTirar={fotoCapa.tirar} />

      <Rotulo>Cor da capa</Rotulo>
      <Cores valor={cor} aoMudar={setCor} />

      <T tam={12.5} cor={cores.texto3} style={{ marginTop: 22, lineHeight: 18 }}>
        Qualquer pessoa da comunidade pode ver e entrar até o último dia. Você participa automaticamente.
      </T>
      <BotaoCriar titulo="Criar desafio" aoPressionar={criar} carregando={enviando} style={{ marginTop: 16 }} />
    </Janela>
  );
}

/* um valor com as setas dos lados: um dia (ou um dia de duração) para cada toque */
function Seletor({ texto, rotulo, aoMenos, aoMais, podeMenos }: { texto: string; rotulo: string; aoMenos: () => void; aoMais: () => void; podeMenos: boolean }) {
  return (
    <View style={st.seletor}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Diminuir ${rotulo}`} disabled={!podeMenos} onPress={aoMenos} hitSlop={6}
        style={({ pressed }) => [st.seta, !podeMenos && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.92 }] }]}>
        <Icone nome="voltar" tamanho={18} cor={cores.texto} />
      </Pressable>
      <T tam={16.5} peso="500" style={{ flex: 1 }} centro>{texto}</T>   {/* na letra normal: na de pixel o 5 e o 3 se confundem com o 8 */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar ${rotulo}`} onPress={aoMais} hitSlop={6}
        style={({ pressed }) => [st.seta, pressed && { transform: [{ scale: 0.92 }] }]}>
        <Icone nome="setaDireita" tamanho={18} cor={cores.texto} />
      </Pressable>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  /* o seletor com as setas: o mesmo vidro leve das pílulas, e cada seta num círculo de vidro dentro dele */
  seletor: {
    flexDirection: 'row', alignItems: 'center', marginTop: 10, height: 56, paddingHorizontal: 5, borderRadius: 28,
    backgroundColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.045)' : cores.fundo2, borderWidth: 1, borderColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.08)' : cores.linha,
  },
  seta: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `rgba(${cores.tinta},0.08)`, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.12)` },
}));
