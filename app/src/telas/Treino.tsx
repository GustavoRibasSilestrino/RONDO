/* Treino: escolher a rotina, registrar série a série, descansar, bater recordes e finalizar.
   Desde 2026-12-26 (pedidos do dono): os treinos são uma pilha de cartões, com a capa que a pessoa escolher (PilhaTreinos.tsx);
   abrir um treino, montar um e o resumo do fim abrem em tela inteira por cima da aba (Janela); um treino concluído só é
   compartilhado se a pessoa quiser (CompartilharTreino.tsx), e não publica mais sozinho; a carga e as repetições de cada série se digitam tocando no número, e no alto ficam só a sua foto e as configurações (TopoAba). */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { EditorTreino, type Rascunho } from '../componentes/EditorTreino';
import type { TreinoPost } from '../api/social';
import { BotaoLargo } from '../componentes/BotaoLargo';
import { Tela, useAviso } from '../componentes/Estrutura';
import { Janela } from '../componentes/Janela';
import { BotaoTopo, TopoAba } from '../componentes/TopoAba';
import { GraficoBarras } from '../componentes/Grafico';
import { Icone, type NomeIcone } from '../componentes/Icone';
import { TelaCapa } from '../componentes/CapaDoTreino';
import { CorpoMusculos } from '../componentes/CorpoMusculos';
import { ImagemConcluido } from '../componentes/ImagemConcluido';
import { PilhaTreinos } from '../componentes/PilhaTreinos';
import { TreinosVazio } from '../componentes/TreinosVazio';
import { Lixeira, type Retangulo } from '../componentes/Lixeira';
import { NumeroDigitavel } from '../componentes/NumeroDigitavel';
import { EscuroContexto, Botao, Chip, T } from '../componentes/Ui';
import type { Rotina } from '../dados';
import { useLoja } from '../estado/loja';
import { diaAtivo, epley, estagnado, inicioDaSemana, melhor1RM, proximaCarga, ultimaVez, volumeDe } from '../lib/calc';
import { exercicioDe, guardarRotina, musculosDe, rotinaDe, todasRotinas } from '../lib/rotinas';
import { descricaoDos } from '../lib/musculos';
import { treinoDoFeito } from '../lib/treinoPost';
import { diaDaSemana, fmt, dataCurta, haQuanto, iso, mmss, num, somarDias } from '../lib/datas';
import { esconderBotaoMais } from '../lib/botaoMais';
import { useLayoutLargo } from '../lib/largura';
import { cores, estilos, larguraMax } from '../tema';
import { BotoesCompartilhar, CompartilharTreino } from './comunidade/CompartilharTreino';

const DESCANSO_MS = 90_000;
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

export function Treino({ aoPerfil, aoOpcoes }: { aoPerfil: () => void; aoOpcoes: () => void }) {
  const { estado } = useLoja();
  const { largo } = useLayoutLargo();   // no computador, o menu lateral já tem a foto e o perfil
  const [resumo, setResumo] = useState<Resumo | null>(null);   // fica aqui: a sessão some quando o treino é finalizado
  const topo = largo ? null : <TopoAba aoPerfil={aoPerfil}><BotaoTopo icone="menu" rotulo="Configurações do treino" aoPressionar={() => aoOpcoes()} /></TopoAba>;
  return (
    <>
      {estado.treinoAtual ? <Sessao aoConcluir={setResumo} topo={topo} /> : <Lista topo={topo} />}
      <Janela aberta={!!resumo} aoFechar={() => setResumo(null)} titulo="Treino concluído">
        {resumo ? <ConteudoResumo r={resumo} /> : null}
      </Janela>
    </>
  );
}

/* ---------- escolher a rotina ---------- */
function Lista({ topo }: { topo: React.ReactNode }) {
  const { estado, commit } = useLoja();
  const { width } = useWindowDimensions();
  const avisar = useAviso();
  const [editor, setEditor] = useState<{ inicial: Rascunho | null } | null>(null);   // o editor aberto: um treino novo ou mudar um próprio
  const [compartilhado, setCompartilhado] = useState<TreinoPost | null>(null);   // o treino concluído que a pessoa vai compartilhar
  const [capaDe, setCapaDe] = useState<string | null>(null);   // o treino que está trocando de capa
  const rotinas = todasRotinas(estado);
  const [serie, setSerie] = useState<'constancia' | 'evolucao'>('constancia');
  const [escolhida, setEscolhida] = useState<string | null>(null);   // a pasta que subiu (primeiro toque)
  const [aberto, setAberto] = useState<string | null>(null);         // a pasta aberta (segundo toque): a janela do treino
  /* a lixeira: onde ela está na tela, se a pasta está em cima dela e o último treino excluído (para desfazer) */
  const lixeira = useRef<Retangulo | null>(null);
  const [sobreLixeira, setSobreLixeira] = useState(false);
  const [desfazer, setDesfazer] = useState<Rotina | null>(null);
  /* a lixeira e o + dividem o pé da tela: com a lixeira à mostra, o + desce e some; ao sair desta tela, ele volta */
  const lixeiraVisivel = !!escolhida && !aberto;
  useEffect(() => { esconderBotaoMais(lixeiraVisivel); }, [lixeiraVisivel]);
  useEffect(() => () => esconderBotaoMais(false), []);
  useEffect(() => {
    if (!desfazer) return undefined;
    const t = setTimeout(() => setDesfazer(null), 5000);
    return () => clearTimeout(t);
  }, [desfazer]);

  const iniciar = (rotinaId: string) =>
    commit((e) => {
      const rotina = rotinaDe(e, rotinaId);
      if (!rotina) return;
      e.treinoAtual = {
        rotina: rotina.id,
        inicio: Date.now(),
        descansoAte: null,
        exercicios: rotina.exercicios.map((ex) => {
          const ult = ultimaVez(e, ex.id);
          const prox = proximaCarga(ult, ex.faixa);
          const kg = prox?.kg ?? ex.inicial;
          const reps = prox?.sobe || !ult ? ex.faixa[0] : ult.series[0].reps;
          return { id: ex.id, series: Array.from({ length: ex.series }, () => ({ kg, reps, ok: false })) };
        }),
      };
    });

  /* editar e excluir os treinos próprios (criar e enviar arquivo ficam no + de baixo: telas/CriarPlano.tsx) */
  const abrirEditar = (r: Rotina) => { setEditor({ inicial: { id: r.id, nome: r.nome, exercicios: r.exercicios, musculos: r.musculos ?? [], foto: r.foto } }); };
  const mudarCapa = (id: string, foto: string | undefined) => commit((e) => { const r = e.rotinasProprias.find((x) => x.id === id); if (r) { if (foto) r.foto = foto; else delete r.foto; } });
  const salvarTreino = (r: Rotina) => {
    commit((e) => guardarRotina(e, r));
    setEditor(null);
    avisar('Treino salvo.');
  };
  const excluirTreino = (id: string) => {
    commit((e) => { e.rotinasProprias = e.rotinasProprias.filter((x) => x.id !== id); });
    setEditor(null);
    avisar('Treino excluído.');
  };

  const ultimaData = (id: string): string | null => [...estado.treinos].reverse().find((t) => t.rotina === id)?.data ?? null;

  /* a semana: segunda a domingo, com os dias em que houve treino */
  const hoje = new Date();
  const segunda = somarDias(hoje, -diaDaSemana(hoje));
  const dias = Array.from({ length: 7 }, (_, k) => { const d = somarDias(segunda, k); return { letra: SEMANA[k], numero: d.getDate(), treinou: estado.treinos.some((t) => t.data === iso(d)), hoje: iso(d) === iso(hoje) }; });
  const naSemana = dias.filter((d) => d.treinou).length;

  /* as últimas 8 semanas: dias ativos (constância) e toneladas levantadas (evolução) */
  const larg = Math.min(width, larguraMax) - 40 - 34;
  const semanaIni = inicioDaSemana(hoje);
  const semanas = Array.from({ length: 8 }, (_, k) => {
    const ini = somarDias(semanaIni, -7 * (7 - k));
    let ativos = 0, volume = 0;
    for (let i = 0; i < 7; i++) {
      const d = iso(somarDias(ini, i));
      if (diaAtivo(estado, d)) ativos++;
      for (const t of estado.treinos) if (t.data === d) volume += t.exercicios.reduce((a, e) => a + volumeDe(e.series), 0);
    }
    return { ativos, volume: volume / 1000, rotulo: dataCurta(iso(ini)) };
  });
  const atualSemana = semanas[7], anteriorSemana = semanas[6];
  const mediaAtivos = semanas.reduce((t, w) => t + w.ativos, 0) / 8;
  const dif = atualSemana.volume - anteriorSemana.volume;

  const totalSeries = (r: Rotina) => r.exercicios.reduce((t, x) => t + x.series, 0);

  /* excluir um treino pela lixeira: o próprio sai da lista; o sugerido e o fixo ficam escondidos (perfil.treinosOcultos). Qualquer
     um sai, inclusive o último (pedido do dono, 2026-11-17). Dá para desfazer por 5 s. */
  const podeExcluir = (id: string): boolean => {
    const x = rotinas.find((y) => y.id === id);
    return !!x;
  };
  const excluir = (id: string) => {
    const x = rotinas.find((y) => y.id === id);
    if (!x || !podeExcluir(id)) return;
    commit((e) => {
      if (x.propria) e.rotinasProprias = e.rotinasProprias.filter((y) => y.id !== id);
      else e.perfil.treinosOcultos = [...new Set([...(e.perfil.treinosOcultos ?? []), id])];
    });
    setEscolhida(null);
    setSobreLixeira(false);
    setDesfazer(x);
  };
  const voltarExcluido = () => {
    const x = desfazer;
    if (!x) return;
    commit((e) => {
      if (x.propria) guardarRotina(e, x);
      else {
        e.perfil.treinosOcultos = (e.perfil.treinosOcultos ?? []).filter((y) => y !== x.id);
        if (e.perfilFit?.treinosOcultos) e.perfilFit.treinosOcultos = e.perfilFit.treinosOcultos.filter((y) => y !== x.id);
      }
    });
    setDesfazer(null);
  };
  const avisoLixeira = escolhida && !podeExcluir(escolhida) ? 'Este treino não pode ser excluído' : undefined;
  const rotinaAberta = aberto ? rotinas.find((x) => x.id === aberto) : undefined;
  const feitoPor = (id: string) => [...estado.treinos].reverse().find((t) => t.rotina === id);   // a última vez que esse treino foi concluído
  const comCapa = capaDe ? rotinas.find((x) => x.id === capaDe) : undefined;
  const capa = <TelaCapa aberta={!!comCapa} aoFechar={() => setCapaDe(null)} nome={comCapa?.nome ?? ''} foto={comCapa?.foto} luz={Math.max(0, rotinas.findIndex((x) => x.id === capaDe))} aoMudar={(foto) => { if (capaDe) mudarCapa(capaDe, foto); }} />;

  return (
    <>
    <Tela semCabecalho={!!topo}>
      {topo}
      {/* a semana (sem treino salvo e sem histórico, ela some: o celular de exemplo fala sozinho) */}
      {rotinas.length || estado.treinos.length ? (
      <View style={st.semana}>
        {/* desde 2026-12-18 (referência do dono): os dias como números grandes e finos, o nome do dia embaixo e um ponto nos
            dias em que houve treino; hoje fica num contorno */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T tam={14} peso="300" cor={cores.texto2}>Esta semana</T>
          <T tam={13} cor={cores.texto2}>{naSemana} {naSemana === 1 ? 'treino' : 'treinos'}</T>
        </View>
        <View style={st.dias} accessible accessibilityLabel={`Esta semana: ${dias.filter((d) => d.treinou).map((d) => d.letra).join(', ') || 'nenhum treino ainda'}`}>
          {dias.map((d, k) => (
            <View key={k} style={[st.dia, d.hoje && st.diaHoje]}>
              <T tam={24} peso="200" style={{ lineHeight: 28, opacity: d.hoje || d.treinou ? 1 : 0.55 }}>{d.numero}</T>
              <T tam={10.5} cor={cores.texto3}>{d.letra}</T>
              <View style={[st.ponto, d.treinou && st.pontoFeito]} />
            </View>
          ))}
        </View>
        {/* as últimas 8 semanas, compacto, dentro do cartão da semana (pedido do dono, 2026-11-17: o gráfico grande ficava colado
            nas pastas). O número da semana e a troca Constância / Evolução numa linha; embaixo, a linha das 8 semanas, baixinha,
            e o resumo em texto (quem não enxerga o gráfico lê o mesmo). */}
        <View style={st.divisor} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 }}>
            <T tam={44} peso="200" style={{ lineHeight: 50 }}>{serie === 'constancia' ? atualSemana.ativos : fmt(atualSemana.volume, 1)}</T>
            <T tam={12} cor={cores.texto2} linhas={1}>{serie === 'constancia' ? (atualSemana.ativos === 1 ? 'dia ativo' : 'dias ativos') : 't levantadas'}</T>
          </View>
          <View style={st.alternar}>
            {([['constancia', 'Constância'], ['evolucao', 'Evolução']] as const).map(([id, rotulo]) => {
              const ativa = serie === id;
              return (
                <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: ativa }} onPress={() => setSerie(id)} hitSlop={6} style={[st.opcao, ativa && st.opcaoAtiva]}>
                  <T tam={11.5} peso={ativa ? '500' : '300'} cor={ativa ? '#ffffff' : cores.texto2}>{rotulo}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ marginTop: 4 }}>
          <GraficoBarras key={serie} valores={semanas.map((w) => (serie === 'constancia' ? w.ativos : w.volume))} rotulos={semanas.map((w) => w.rotulo)} largura={larg} altura={132} maximo={serie === 'constancia' ? 7 : undefined}
            formato={(v) => (serie === 'constancia' ? `${v} ${v === 1 ? 'dia' : 'dias'}` : `${fmt(v, 1)} t`)} />
        </View>
        <T tam={12} cor={cores.texto2} style={{ marginTop: 10 }}>
          {serie === 'constancia' ? `Média de ${fmt(mediaAtivos, 1)} dias por semana nas últimas 8` : `${dif >= 0 ? '+' : '−'}${fmt(Math.abs(dif), 1)} t em relação à semana passada`}
        </T>
      </View>
      ) : null}

      {/* os treinos da pessoa, numa pilha de cartões. Sem nenhum, o celular de exemplo com "Meus treinos" e o botão Novo treino */}
      {rotinas.length ? (
        <View style={{ marginTop: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
            <T tam={22} peso="200">Seus treinos</T>
            <T tam={12.5} cor={cores.texto3}>{rotinas.length} {rotinas.length === 1 ? 'treino' : 'treinos'}</T>
          </View>
          <PilhaTreinos rotinas={rotinas} ultimaData={ultimaData} aoAbrir={(id) => setAberto(id)} aoComecar={iniciar} aoCapa={setCapaDe} />
        </View>
      ) : <TreinosVazio aoNovo={() => setEditor({ inicial: null })} />}

      {/* o treino aberto, em tela inteira por cima da aba: os músculos, os exercícios e, parado no pé, o botão de começar */}
      <Janela
        aberta={!!rotinaAberta} aoFechar={() => setAberto(null)} titulo={rotinaAberta?.nome ?? ''}
        subtitulo={rotinaAberta ? `${rotinaAberta.exercicios.length} ${rotinaAberta.exercicios.length === 1 ? 'exercício' : 'exercícios'}, com ${totalSeries(rotinaAberta)} séries no total.` : undefined}
        rodape={rotinaAberta ? (
          <View style={st.rodape}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T tam={12} cor={cores.texto2} linhas={1}>{ultimaData(rotinaAberta.id) ? `Último: ${haQuanto(ultimaData(rotinaAberta.id)!)}` : 'Primeira vez'}</T>
              <T tam={19} peso="400" linhas={1}>{rotinaAberta.minutos} min</T>
            </View>
            <BotaoLargo titulo="Começar treino" icone="treino" aoPressionar={() => { const id = rotinaAberta.id; setAberto(null); iniciar(id); }} />
          </View>
        ) : null}
      >
        {rotinaAberta ? (
          <View style={{ gap: 10 }}>
            {/* a anatomia: o que deve ser sentido no corpo durante este treino (pedido do dono, 2026-11-17) */}
            {musculosDe(rotinaAberta).length ? (
              <View style={st.anatomia}>
                <View style={st.figura}><CorpoMusculos grupos={musculosDe(rotinaAberta)} largura={88} /></View>
                <View style={{ flex: 1, gap: 6 }}>
                  <T tam={13} cor={cores.texto2}>Onde você deve sentir</T>
                  <T tam={17} peso="400" style={{ lineHeight: 23 }}>{descricaoDos(musculosDe(rotinaAberta)).replace(/^./, (c) => c.toUpperCase())}</T>
                  <T tam={12.5} cor={cores.texto2} style={{ lineHeight: 18 }}>O músculo trabalhando: aquece, cansa e "queima" nas últimas repetições. Dor aguda ou na articulação não é normal: pare e ajuste.</T>
                </View>
              </View>
            ) : null}
            <View style={st.listaEx}>
              {rotinaAberta.exercicios.map((x, k) => (
                <View key={x.id} style={[st.linhaEx, k > 0 && st.linhaExDivisa]}>
                  <View style={st.numero}><T tam={13} peso="500">{k + 1}</T></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T tam={15} peso="400" linhas={2}>{x.nome}</T>
                    <T tam={12.5} cor={cores.texto2}>{x.series} {x.series === 1 ? 'série' : 'séries'} de {x.faixa[0] === x.faixa[1] ? x.faixa[0] : `${x.faixa[0]} a ${x.faixa[1]}`}</T>
                  </View>
                  {x.inicial > 0 ? <T tam={15} peso="500">{num(x.inicial)} kg</T> : null}
                </View>
              ))}
            </View>
            {/* a capa, compartilhar (só o que já foi concluído), editar e excluir (dá para desfazer por 5 s) */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              {rotinaAberta.propria ? <Acao icone="imagem" rotulo="Capa" aoPressionar={() => setCapaDe(rotinaAberta.id)} /> : null}
              {feitoPor(rotinaAberta.id) ? <Acao icone="compartilhar" rotulo="Enviar" aoPressionar={() => setCompartilhado(treinoDoFeito(feitoPor(rotinaAberta.id)!))} /> : null}
              {rotinaAberta.propria ? <Acao icone="lapis" rotulo="Editar" aoPressionar={() => { setAberto(null); abrirEditar(rotinaAberta); }} /> : null}
              <Acao icone="lixo" rotulo="Excluir" cor={cores.erro} aoPressionar={() => { const id = rotinaAberta.id; setAberto(null); excluir(id); }} />
            </View>
            {/* dentro da janela do treino: no iPhone, uma tela só abre por cima de outra se for filha dela */}
            {capa}
            <CompartilharTreino treino={compartilhado} aoFechar={() => setCompartilhado(null)} />
          </View>
        ) : null}
      </Janela>
      {rotinaAberta ? null : capa}
      <EditorTreino aberto={!!editor} inicial={editor?.inicial ?? null} aoFechar={() => setEditor(null)} aoSalvar={salvarTreino} aoExcluir={excluirTreino} />
    </Tela>
    <Lixeira
      visivel={lixeiraVisivel}
      sobre={sobreLixeira}
      aviso={avisoLixeira}
      aoTocar={() => { if (escolhida) excluir(escolhida); }}
      aoMedir={(ret) => { lixeira.current = ret; }}
      aoCancelar={() => { setEscolhida(null); setSobreLixeira(false); }}
    />
    {desfazer ? (
      <View pointerEvents="box-none" style={st.desfazerFaixa}>
        <View style={st.desfazer} accessibilityLiveRegion="polite">
          {/* a faixa usa o fundo do aviso, que no claro é branco: o texto segue o tema */}
          <T tam={13.5} cor={cores.tinta === '255,255,255' ? '#ffffff' : cores.texto} style={{ flex: 1 }} linhas={1}>{desfazer.nome} excluído</T>
          <Pressable accessibilityRole="button" onPress={voltarExcluido} hitSlop={10}><T tam={13.5} peso="500" cor={cores.tinta === '255,255,255' ? '#bfbfbf' : cores.destaque2}>Desfazer</T></Pressable>
        </View>
      </View>
    ) : null}
    </>
  );
}

/* ---------- treino em andamento ---------- */
type Resumo = { treino: TreinoPost; volume: number; series: number; recordes: string[] };

/* a carga é mais larga que as repetições: "102,5" precisa caber inteiro entre o − e o + */
const LARGURA_CARGA = 1.32;

/* um contador com − e + nas pontas e o valor grande no meio; tocar no valor abre o teclado de números (2026-12-26, pedido do dono) */
function Contador({ rotulo, valor, passo, casas, min, max, unidade, aoMudar, feita, largura = 1 }: { largura?: number; rotulo: string; valor: number; passo: number; casas?: number; min: number; max: number; unidade: string; aoMudar: (v: number) => void; feita: boolean }) {
  const mudar = (d: number) => aoMudar(Math.min(max, Math.max(min, Math.round((valor + d) * 100) / 100)));
  return (
    <View style={[st.contador, { flex: largura }, feita && st.contadorFeito]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Diminuir ${rotulo}`} onPress={() => mudar(-passo)} hitSlop={4} style={st.botaoContador}><Icone nome="menos" tamanho={16} cor={cores.texto} /></Pressable>
      <NumeroDigitavel rotulo={rotulo} valor={valor} aoMudar={aoMudar} min={min} max={max} casas={casas} unidade={unidade} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar ${rotulo}`} onPress={() => mudar(passo)} hitSlop={4} style={st.botaoContador}><Icone nome="mais" tamanho={16} cor={cores.texto} /></Pressable>
    </View>
  );
}

function Sessao({ aoConcluir, topo }: { aoConcluir: (r: Resumo) => void; topo: React.ReactNode }) {
  const { estado, commit } = useLoja();
  const avisar = useAviso();
  const ta = estado.treinoAtual;
  const [agora, setAgora] = useState(Date.now());
  const [descartar, setDescartar] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  if (!ta) return null;   // o pai troca para a lista; o resumo é mostrado por ele

  const rotina = rotinaDe(estado, ta.rotina);
  const restante = ta.descansoAte ? Math.max(0, Math.ceil((ta.descansoAte - agora) / 1000)) : 0;
  const hoje = new Date();
  const totalSeries = ta.exercicios.reduce((t, ex) => t + ex.series.length, 0);
  const feitas = ta.exercicios.reduce((t, ex) => t + ex.series.filter((s) => s.ok).length, 0);
  const volumeAgora = ta.exercicios.reduce((t, ex) => t + ex.series.filter((s) => s.ok).reduce((a, s) => a + s.kg * s.reps, 0), 0);

  const mudarSerie = (i: number, j: number, campo: 'kg' | 'reps', valor: number) =>
    commit((e) => { const s = e.treinoAtual?.exercicios[i]?.series[j]; if (s) s[campo] = valor; });

  const alternar = (i: number, j: number) => {
    commit((e) => {
      const t = e.treinoAtual;
      const s = t?.exercicios[i]?.series[j];
      if (!t || !s) return;
      s.ok = !s.ok;
      if (s.ok) t.descansoAte = Date.now() + DESCANSO_MS;   // marcou a série: começa o descanso
    });
    setAgora(Date.now());   // o relógio da tela só anda a cada meio segundo: acerta já, para o descanso começar em 01:30
  };

  const adicionarSerie = (i: number) =>
    commit((e) => {
      const lista = e.treinoAtual?.exercicios[i]?.series;
      if (!lista) return;
      const ultima = lista[lista.length - 1];
      lista.push({ kg: ultima?.kg ?? 20, reps: ultima?.reps ?? 8, ok: false });
    });

  const pularDescanso = () => commit((e) => { if (e.treinoAtual) e.treinoAtual.descansoAte = null; });

  const finalizar = () => {
    const feitos = ta.exercicios
      .map((ex) => ({ id: ex.id, nome: exercicioDe(estado, ex.id)?.nome ?? ex.id, series: ex.series.filter((s) => s.ok).map(({ kg, reps }) => ({ kg, reps })) }))
      .filter((ex) => ex.series.length > 0);
    if (feitos.length === 0) { avisar('Marque pelo menos uma série como feita.'); return; }

    const recordes = feitos.flatMap((ex) => {
      const antes = melhor1RM(estado, ex.id);
      const agoraRm = Math.max(...ex.series.map((s) => epley(s.kg, s.reps)));
      return antes > 0 && agoraRm > antes + 0.01 ? [`${ex.nome}, ${num(Math.round(agoraRm))} kg de 1RM`] : [];
    });
    const volume = feitos.reduce((t, ex) => t + volumeDe(ex.series), 0);
    const nome = rotina?.nome ?? 'Treino';
    const fim = Date.now();

    const concluido = { data: iso(), rotina: ta.rotina, nome, inicio: ta.inicio, fim, exercicios: feitos };
    commit((e) => {
      const hojeIso = iso();
      e.treinos.push(concluido);
      e.treinoAtual = null;
      e.checkins[hojeIso] = true;
    });
    aoConcluir({ treino: treinoDoFeito(concluido), volume, series: feitos.reduce((t, ex) => t + ex.series.length, 0), recordes });
  };

  const descartarTreino = () => {
    if (!descartar) { setDescartar(true); return; }
    commit((e) => { e.treinoAtual = null; });
    avisar('Treino descartado.');
  };

  return (
    <Tela semCabecalho={!!topo}>
      {topo}
      {/* nome da rotina, tempo e finalizar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: topo ? 16 : 0 }}>
        <View style={{ flex: 1 }}>
          <T tam={20} peso="500" linhas={2} style={{ letterSpacing: -0.3, lineHeight: 25 }}>{rotina?.nome}</T>
          <View style={st.tempo}><Icone nome="relogio" tamanho={14} cor={cores.texto} /><T tam={13} peso="500">{mmss((agora - ta.inicio) / 1000)}</T></View>
        </View>
        {rotina && musculosDe(rotina).length ? <View style={[st.figura, { padding: 4, borderRadius: 12 }]}><CorpoMusculos grupos={musculosDe(rotina)} largura={36} /></View> : null}
        <Botao pequeno titulo="Finalizar" icone="ok" aoPressionar={finalizar} />
      </View>

      {/* progresso da sessão */}
      <View style={st.progresso}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T tam={13} peso="500">{feitas} de {totalSeries} séries</T>
          <T tam={13}>{fmt(volumeAgora / 1000, 2)} t de volume</T>
        </View>
        <View style={st.trilho}><View style={[st.enche, { width: `${totalSeries ? (feitas / totalSeries) * 100 : 0}%` }]} /></View>
      </View>

      {/* descanso: aparece depois de marcar uma série */}
      {restante > 0 ? (
        <View style={st.descanso}>
          <EscuroContexto.Provider value>{/* o cartão do descanso é roxo-escuro: texto claro */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Icone nome="relogio" tamanho={20} cor="#ffffff" />
            <View>
              <T tam={13} peso="400">Descanso</T>
              <T tam={24} peso="500">{mmss(restante)}</T>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Pular o descanso" onPress={pularDescanso} style={st.pular}>
            <T tam={13} peso="500">Pular</T>
          </Pressable>
          <View style={st.descansoTrilho}><View style={[st.descansoEnche, { width: `${(restante * 1000 / DESCANSO_MS) * 100}%` }]} /></View>
          </EscuroContexto.Provider>
        </View>
      ) : null}

      {ta.exercicios.map((exAtual, i) => {
        const def = exercicioDe(estado, exAtual.id);
        if (!def) return null;
        const ult = ultimaVez(estado, def.id);
        const prox = proximaCarga(ult, def.faixa);
        const historico = melhor1RM(estado, def.id);
        const sessao = exAtual.series.filter((s) => s.ok).map((s) => epley(s.kg, s.reps));
        const recorde = sessao.length > 0 && historico > 0 && Math.max(...sessao) > historico + 0.01;
        const parado = estagnado(estado, def.id, hoje);
        const feitasEx = exAtual.series.filter((s) => s.ok).length;
        const completo = feitasEx === exAtual.series.length;
        return (
          <View key={def.id} style={[st.exercicio, completo && st.exercicioFeito]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[st.indice, completo && { backgroundColor: cores.bom }]}>
                {completo ? <Icone nome="ok" tamanho={16} cor="#04140c" espessura={2.6} /> : <T tam={13} peso="500">{i + 1}</T>}
              </View>
              <View style={{ flex: 1 }}>
                <T tam={18} peso="500" linhas={1} style={{ letterSpacing: -0.2 }}>{def.nome}</T>
                <T tam={12} style={{ marginTop: 2, opacity: 0.8 }} linhas={1}>
                  {ult ? `Última vez: ${num(Math.max(...ult.series.map((s) => s.kg)))} kg × ${ult.series[0].reps} · 1RM ${num(Math.round(historico))} kg` : `Faixa: ${def.faixa[0]} a ${def.faixa[1]} repetições`}
                </T>
              </View>
              <T tam={12.5} peso="500" style={{ opacity: 0.8 }}>{feitasEx}/{exAtual.series.length}</T>
            </View>

            {recorde || parado ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                {recorde ? <Chip texto="RECORDE" tom="bom" /> : null}
                {parado ? <Chip texto="ESTAGNOU" tom="alerta" /> : null}
              </View>
            ) : null}

            {prox ? (
              <View style={st.dica}>
                <Icone nome="evolucao" tamanho={16} cor={cores.texto} />
                <T tam={12.5} style={{ flex: 1, lineHeight: 17 }}>
                  {prox.sobe ? `Topo da faixa batido. Próxima carga: ${num(prox.kg)} kg` : `Mantenha ${num(prox.kg)} kg até bater ${def.faixa[1]} repetições em todas as séries`}
                </T>
              </View>
            ) : null}

            {/* cabeçalho da tabela de séries */}
            <View style={st.cabecalho}>
              <T tam={10.5} style={{ width: 30, textAlign: 'center', opacity: 0.75 }}>Série</T>
              <T tam={10.5} style={{ flex: LARGURA_CARGA, textAlign: 'center', opacity: 0.75 }}>Carga</T>
              <T tam={10.5} style={{ flex: 1, textAlign: 'center', opacity: 0.75 }}>Repetições</T>
              <View style={{ width: 44 }} />
            </View>

            <View style={{ gap: 8 }}>
              {exAtual.series.map((s, j) => (
                <View key={j} style={[st.serie, s.ok && st.serieFeita]}>
                  <View style={st.numeroSerie}><T tam={13} peso="500" style={{ opacity: 0.8 }}>{j + 1}</T></View>
                  <Contador largura={LARGURA_CARGA} rotulo={`carga da série ${j + 1}`} valor={s.kg} passo={def.passo} casas={2} min={0} max={500} unidade="kg" aoMudar={(v) => mudarSerie(i, j, 'kg', v)} feita={s.ok} />
                  <Contador rotulo={`repetições da série ${j + 1}`} valor={s.reps} passo={1} min={1} max={50} unidade="reps" aoMudar={(v) => mudarSerie(i, j, 'reps', v)} feita={s.ok} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Série ${j + 1} ${s.ok ? 'feita' : 'pendente'}`}
                    onPress={() => alternar(i, j)}
                    style={[st.marcar, s.ok && { backgroundColor: cores.bom, borderColor: cores.bom }]}
                  >
                    <Icone nome="ok" tamanho={20} cor={s.ok ? '#ffffff' : cores.texto3} espessura={2.2} />
                  </Pressable>
                </View>
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={() => adicionarSerie(i)} style={st.adicionar}>
              <Icone nome="mais" tamanho={15} cor={cores.texto} />
              <T tam={13} peso="500">Adicionar série</T>
            </Pressable>
          </View>
        );
      })}

      <View style={{ height: 26 }} />
      <Botao tipo="discreto" titulo={descartar ? 'Toque de novo para descartar' : 'Descartar treino'} aoPressionar={descartarTreino} />
    </Tela>
  );
}

/* as ações do treino aberto: o ícone e o nome embaixo, três do mesmo tamanho */
function Acao({ icone, rotulo, cor, aoPressionar }: { icone: NomeIcone; rotulo: string; cor?: string; aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={aoPressionar} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.acao, hovered && { borderColor: cores.linha2 }, pressed && { opacity: 0.7 }]}>
      <Icone nome={icone} tamanho={20} cor={cor ?? cores.texto} />
      <T tam={12.5} peso="400" cor={cor ?? cores.texto} linhas={1}>{rotulo}</T>
    </Pressable>
  );
}

/* o fim do treino: a imagem de concluído, os números, os recordes e o que fazer com ela */
function ConteudoResumo({ r }: { r: Resumo }) {
  const numeros = [
    { nome: 'Volume', valor: fmt(r.volume / 1000, 1), unidade: 't' },
    { nome: 'Séries', valor: String(r.series), unidade: '' },
    { nome: 'Tempo', valor: String(r.treino.minutos), unidade: 'min' },
  ];
  return (
    <View style={{ alignItems: 'center', gap: 30, paddingTop: 12 }}>
      <ImagemConcluido treino={r.treino} largura={300} />
      <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
        {numeros.map((m) => (
          <View key={m.nome} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <T tam={38} peso="200" linhas={1} style={{ lineHeight: 46 }}>{m.valor}</T>
              {m.unidade ? <T tam={14} cor={cores.texto2}>{m.unidade}</T> : null}
            </View>
            <T tam={13} cor={cores.texto2}>{m.nome}</T>
          </View>
        ))}
      </View>
      {r.recordes.length ? (
        <View style={{ alignSelf: 'stretch', gap: 6 }}>
          <T tam={14} centro cor={cores.texto2}>{r.recordes.length === 1 ? 'Recorde novo' : 'Recordes novos'}</T>
          {r.recordes.map((x) => <T key={x} tam={16} centro style={{ lineHeight: 23 }}>{x}</T>)}
        </View>
      ) : null}
      <BotoesCompartilhar treino={r.treino} />
      <T tam={13} centro cor={cores.texto2}>Check-in de hoje registrado.</T>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  /* lista */
  semana: { marginTop: 18, padding: 18, borderRadius: 28, backgroundColor: cores.cartao },
  dias: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginHorizontal: -4 },
  dia: { width: 42, alignItems: 'center', gap: 2, paddingTop: 6, paddingBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: 'transparent' },
  diaHoje: { borderColor: cores.linha2, backgroundColor: cores.cartao2 },
  ponto: { width: 5, height: 5, borderRadius: 3, marginTop: 4, backgroundColor: cores.linha2 },
  pontoFeito: { backgroundColor: '#c9ef7a' },
  hero: { marginTop: 14, padding: 20, borderRadius: 28, borderWidth: 1.5, borderColor: cores.destaqueForte, backgroundColor: cores.cartao },
  selo: { alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, backgroundColor: cores.destaqueForte },
  metas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: cores.cartao2 },
  desfazerFaixa: { position: 'absolute', left: 0, right: 0, bottom: 16 + 64 + 12 + 58 + 14, alignItems: 'center' },   // acima do + do canto, para não ficar por baixo dele
  desfazer: { flexDirection: 'row', alignItems: 'center', gap: 16, width: 300, maxWidth: '86%', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999, backgroundColor: cores.aviso, boxShadow: '0 16px 34px -14px rgba(35,35,35,0.8)' },
  acao: { flex: 1, minWidth: 0, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 18, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao },
  anatomia: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingBottom: 14 },
  /* a figura foi desenhada para fundo escuro: no claro ela fica num quadro verde-escuro, onde o contorno do corpo aparece */
  figura: { padding: 8, borderRadius: 18, backgroundColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.05)' : cores.destaqueForte },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listaEx: { borderRadius: 22, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao, paddingHorizontal: 14 },
  linhaEx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  linhaExDivisa: { borderTopWidth: 1, borderTopColor: cores.linha },
  numero: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao2 },
  divisor: { height: 1, backgroundColor: cores.linha, marginTop: 14, marginBottom: 12 },
  alternar: { flexDirection: 'row', padding: 3, borderRadius: 999, backgroundColor: cores.cartao2 },
  opcao: { alignItems: 'center', justifyContent: 'center', minHeight: 32, paddingHorizontal: 12, borderRadius: 999 },   // + hitSlop 6: alvo de 44 px
  opcaoAtiva: { backgroundColor: cores.destaqueForte },

  /* sessão */
  tempo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  progresso: { marginTop: 16, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao },
  trilho: { height: 8, borderRadius: 4, backgroundColor: cores.cartao2, marginTop: 10, overflow: 'hidden' },
  enche: { height: 8, borderRadius: 4, backgroundColor: cores.destaqueForte },
  descanso: { marginTop: 14, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 16, paddingRight: 12, borderRadius: 20, backgroundColor: cores.destaqueForte, overflow: 'hidden' },
  pular: { paddingVertical: 9, paddingHorizontal: 18, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.2)' },
  descansoTrilho: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.18)' },
  descansoEnche: { height: 4, backgroundColor: '#ffffff' },
  exercicio: { marginTop: 16, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: cores.linha2, backgroundColor: cores.cartao },
  exercicioFeito: { borderColor: `${cores.bom}66` },
  indice: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao2 },
  dica: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: cores.cartao2 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 8 },
  serie: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 18, borderWidth: 1, borderColor: 'transparent' },
  serieFeita: { backgroundColor: `${cores.bom}1a`, borderColor: `${cores.bom}55` },
  numeroSerie: { width: 30, alignItems: 'center' },
  contador: { minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 16, backgroundColor: cores.cartao2 },
  contadorFeito: { opacity: 0.85 },
  botaoContador: { width: 29, height: 44, alignItems: 'center', justifyContent: 'center' },
  marcar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: cores.linha2, backgroundColor: cores.cartao },
  adicionar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, minHeight: 46, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: cores.linha2 },
}));
