/* Criar ou editar um treino próprio: nome, músculos trabalhados e a lista de exercícios (séries, repetições e carga).
   Também serve de revisão para o que veio de um arquivo: a pessoa confere, ajusta e salva.
   Desde 2026-12-26 (pedidos do dono): em tela inteira por cima da aba (Janela), com o resumo e o Salvar parados no pé, a capa do
   treino (uma foto ou a luz do RONDO, CapaDoTreino.tsx), e as séries, as repetições e a carga se digitam tocando no número. */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Exercicio, Rotina } from '../dados';
import { useLoja } from '../estado/loja';
import { minutosDe } from '../lib/rotinas';
import { GRUPOS_SEM_APARELHO, TREINOS_EM_CASA, exercicioSemAparelho, montarTreinoEmCasa } from '../lib/semAparelho';
import { OPCOES_MUSCULO, inferirMusculos, type GrupoMuscular } from '../lib/musculos';
import { cores, estilos } from '../tema';
import { BotaoLargo } from './BotaoLargo';
import { CampoFlutuante } from './CampoFlutuante';
import { ImagemCapa, TelaCapa } from './CapaDoTreino';
import { Confirmacao } from './Confirmacao';
import { CorpoMusculos } from './CorpoMusculos';
import { Icone } from './Icone';
import { Janela } from './Janela';
import { Botao, Passo, T } from './Ui';

/* um treino em edição: `id` vazio é um treino novo */
export type Rascunho = { id: string; nome: string; exercicios: Exercicio[]; musculos: GrupoMuscular[]; foto?: string };

let seq = 0;
const novoExercicio = (): Exercicio => ({ id: `x${Date.now().toString(36)}${(seq++).toString(36)}`, nome: '', series: 3, faixa: [8, 12], passo: 2.5, inicial: 20 });
const passoDe = (kg: number): number => (kg >= 100 ? 5 : kg >= 40 ? 2.5 : kg >= 15 ? 2 : 1);

type Props = {
  aberto: boolean;
  inicial: Rascunho | null;
  aoFechar: () => void;
  aoSalvar: (r: Rotina) => void;
  aoExcluir?: (id: string) => void;
};

export function EditorTreino({ aberto, inicial, aoFechar, aoSalvar, aoExcluir }: Props) {
  const { estado } = useLoja();
  const treinaEmCasa = ['casa', 'rua', 'misto'].includes(estado.perfilFit?.local ?? '');   // quem disse que treina em casa já vê os exercícios sem aparelho abertos
  const [semAberto, setSemAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [dica, setDica] = useState('Treino de Pernas');   // a sugestão de nome, mostrada como dica no campo
  const [musculos, setMusculos] = useState<GrupoMuscular[]>([]);
  const [exercicios, setExercicios] = useState<Exercicio[]>([]);
  const [tentou, setTentou] = useState(false);
  const [foto, setFoto] = useState<string | undefined>(undefined);
  const [capaAberta, setCapaAberta] = useState(false);
  const partida = useRef<string | null>(null);   // como o treino estava ao abrir, para saber se algo mudou

  /* ao abrir, carrega o rascunho (ou começa vazio, com um exercício para preencher) */
  useEffect(() => {
    if (!aberto) return;
    /* treino novo: o nome começa vazio, para a pessoa nomear (pedido do dono, 2026-11-17); a sugestão vira a dica do campo */
    const nomeInicial = inicial?.id ? inicial.nome : '';
    const lista = inicial?.exercicios.length ? inicial.exercicios : [novoExercicio()];
    setNome(nomeInicial);
    setDica(inicial?.nome || 'Treino de Pernas');
    setMusculos(inicial?.musculos ?? []);
    setExercicios(lista);
    setFoto(inicial?.foto);
    setCapaAberta(false);
    /* o que veio pronto (de um arquivo ou em casa) já conta como trabalho feito: fechar pergunta antes */
    partida.current = inicial && !inicial.id ? '' : JSON.stringify([nomeInicial.trim(), [...(inicial?.musculos ?? [])].sort(), lista, inicial?.foto ?? '']);
    setTentou(false);
    setSemAberto(treinaEmCasa);
  }, [aberto, inicial, treinaEmCasa]);

  const mudar = (id: string, parte: Partial<Exercicio>) => setExercicios((l) => l.map((x) => (x.id === id ? { ...x, ...parte } : x)));
  const marcado = (grupos: GrupoMuscular[]) => grupos.every((g) => musculos.includes(g));
  const alternar = (grupos: GrupoMuscular[]) => setMusculos((m) => (marcado(grupos) ? m.filter((g) => !grupos.includes(g)) : [...new Set([...m, ...grupos])]));

  /* um exercício sem aparelho entra na lista (no lugar do campo vazio, se for o único) */
  const adicionarSem = (b: { nome: string; series: number; faixa: [number, number] }) => setExercicios((l) => {
    const novo = exercicioSemAparelho(b);
    return l.length === 1 && l[0].nome.trim() === '' ? [novo] : [...l, novo];
  });
  const usarPronto = (i: number) => { const t = montarTreinoEmCasa(i); setDica(t.nome); setMusculos(t.musculos); setExercicios(t.exercicios); };

  const nomeOk = nome.trim().length >= 2;
  const validos = exercicios.filter((x) => x.nome.trim().length >= 2);
  const podeSalvar = nomeOk && validos.length > 0;
  const editando = !!inicial?.id;

  const salvar = () => {
    setTentou(true);
    if (!podeSalvar) return;
    const lista = validos.map((x) => ({ ...x, nome: x.nome.trim(), passo: passoDe(x.inicial), faixa: [Math.min(...x.faixa), Math.max(...x.faixa)] as [number, number] }));
    aoSalvar({ id: inicial?.id || `p${Date.now().toString(36)}`, nome: nome.trim(), minutos: minutosDe(lista), exercicios: lista, musculos: musculos.length ? musculos : inferirMusculos(lista.map((x) => x.nome)), propria: true, ...(foto ? { foto } : null) });
  };

  /* com algo já montado, o X pergunta antes: um toque sem querer não joga fora o treino */
  const retrato = JSON.stringify([nome.trim(), [...musculos].sort(), exercicios, foto ?? '']);
  const mudou = partida.current !== null && partida.current !== retrato;
  const minutos = minutosDe(validos);
  const [saindo, setSaindo] = useState(false);
  const sair = () => { if (mudou) setSaindo(true); else aoFechar(); };
  const luz = Math.max(0, inicial?.id ? estado.rotinasProprias.findIndex((x) => x.id === inicial.id) : estado.rotinasProprias.length);

  return (
    <Janela
      aberta={aberto} aoFechar={sair}
      titulo={editando ? 'Editar treino' : 'Novo treino'} subtitulo="Dê um nome, escolha os músculos e monte os exercícios."
      rodape={(
        <View style={st.rodape}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T tam={12} cor={cores.texto2} linhas={1}>{validos.length} {validos.length === 1 ? 'exercício' : 'exercícios'}</T>
            <T tam={19} peso="400" linhas={1}>{validos.length ? `${minutos} min` : '0 min'}</T>
          </View>
          <BotaoLargo titulo="Salvar treino" icone="ok" aoPressionar={salvar} />
        </View>
      )}
    >
      <View style={{ gap: 26 }}>
        <CampoFlutuante
          rotulo={nome ? 'Nome do treino' : `Nome (ex.: ${dica})`} icone="halter" value={nome} onChangeText={setNome} maxLength={40} returnKeyType="done"
          erro={tentou && !nomeOk ? 'Dê um nome ao treino (2 letras ou mais).' : undefined}
        />

        {/* a capa: uma foto da pessoa ou a luz do RONDO */}
        <Pressable accessibilityRole="button" accessibilityLabel="Escolher a capa do treino" onPress={() => setCapaAberta(true)} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.capa, (pressed || hovered) && { opacity: 0.88 }]}>
          <ImagemCapa foto={foto} luz={luz} />
          {/* cada ícone numa View: solto, o desenho ficaria atrás da capa */}
          <View><Icone nome="imagem" tamanho={20} cor="#ffffff" /></View>
          <T tam={16} cor="#ffffff" style={{ flex: 1 }}>{foto ? 'Trocar a capa' : 'Escolher a capa'}</T>
          <View><Icone nome="setaDireita" tamanho={17} cor="#ffffff" /></View>
        </Pressable>

        {/* músculos: marcar pinta a figura */}
        <View>
          <View style={st.musculos}>
            <View style={{ flex: 1 }}><Parte titulo="Músculos trabalhados" frase="Marque para ver no corpo." /></View>
            {/* a figura foi desenhada para fundo escuro: fica num quadro verde-escuro, onde o contorno do corpo aparece */}
            <View style={st.figura}><CorpoMusculos grupos={musculos} largura={50} /></View>
          </View>
          <View style={st.chips}>
            {OPCOES_MUSCULO.map((o) => {
              const on = marcado(o.grupos);
              return (
                <Pressable key={o.rotulo} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => alternar(o.grupos)} hitSlop={3} style={({ pressed }) => [st.chip, on && st.chipOn, pressed && { opacity: 0.8 }]}>
                  <T tam={13} peso={on ? '500' : '400'} cor={on ? '#ffffff' : cores.texto}>{o.rotulo}</T>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* exercícios */}
        <View>
          <Parte titulo="Exercícios" frase="Toque no número para digitar." />
          <View style={{ gap: 12 }}>
            {exercicios.map((x, i) => (
              <View key={x.id} style={st.exercicio}>
                <View style={st.exercicioTopo}>
                  <View style={st.numero}><T tam={13} peso="500" cor="#ffffff">{i + 1}</T></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <CampoFlutuante rotulo="Nome do exercício" value={x.nome} onChangeText={(v) => mudar(x.id, { nome: v })} maxLength={60} returnKeyType="done" />
                  </View>
                  {exercicios.length > 1 ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${x.nome || `exercício ${i + 1}`}`} onPress={() => setExercicios((l) => l.filter((y) => y.id !== x.id))} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.remover, (pressed || hovered) && { backgroundColor: cores.cartao2 }]}>
                      <Icone nome="lixo" tamanho={18} cor={cores.texto2} />
                    </Pressable>
                  ) : null}
                </View>
                <View style={st.grade}>
                  <View style={st.celula}><T tam={12} cor={cores.texto2}>Séries</T><Passo rotulo="Séries" valor={x.series} aoMudar={(v) => mudar(x.id, { series: v })} min={1} max={10} /></View>
                  <View style={st.celula}><T tam={12} cor={cores.texto2}>Carga</T><Passo rotulo="Carga" valor={x.inicial} aoMudar={(v) => mudar(x.id, { inicial: v })} passo={x.inicial >= 40 ? 2.5 : 1} casas={2} min={0} max={500} unidade="kg" /></View>
                  {/* no meio da digitação, um limite não puxa o outro: "1" a caminho de "12" não pode derrubar o mínimo */}
                  <View style={st.celula}><T tam={12} cor={cores.texto2}>Repetições de</T><Passo rotulo="Repetições mínimas" valor={x.faixa[0]} aoMudar={(v, digitando) => mudar(x.id, { faixa: [v, digitando ? x.faixa[1] : Math.max(v, x.faixa[1])] })} min={1} max={50} /></View>
                  <View style={st.celula}><T tam={12} cor={cores.texto2}>até</T><Passo rotulo="Repetições máximas" valor={x.faixa[1]} aoMudar={(v, digitando) => mudar(x.id, { faixa: [digitando ? x.faixa[0] : Math.min(x.faixa[0], v), v] })} min={1} max={80} /></View>
                </View>
              </View>
            ))}
            <Pressable accessibilityRole="button" accessibilityLabel="Adicionar exercício" onPress={() => setExercicios((l) => [...l, novoExercicio()])} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.adicionar, (pressed || hovered) && { backgroundColor: cores.cartao }]}>
              <Icone nome="mais" tamanho={18} cor={cores.texto} />
              <T tam={14} peso="500">Adicionar exercício</T>
            </Pressable>
            {tentou && validos.length === 0 ? <T tam={12.5} cor={cores.erro}>Preencha o nome de pelo menos um exercício.</T> : null}
          </View>
        </View>

        {/* sem aparelho: dá para treinar sozinho, em casa ou na rua, só com o peso do corpo */}
        <View style={st.sem}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: semAberto }} onPress={() => setSemAberto((v) => !v)} style={st.semTopo}>
            <View style={{ flex: 1 }}>
              <T tam={14.5} peso="500">Sem aparelho, para fazer em casa</T>
              <T tam={12.5} cor={cores.texto2} style={{ marginTop: 2, lineHeight: 18 }}>Toque para adicionar. Carga 0 kg é só o peso do corpo.</T>
            </View>
            <Icone nome={semAberto ? 'menos' : 'mais'} tamanho={18} cor={cores.texto} />
          </Pressable>
          {semAberto ? (
            <View style={{ gap: 18, marginTop: 16 }}>
              {!editando ? (
                <View style={{ gap: 8 }}>
                  <T tam={13} cor={cores.texto2}>Treinos prontos</T>
                  <View style={st.chips}>
                    {TREINOS_EM_CASA.map((t, i) => (
                      <Pressable key={t.nome} accessibilityRole="button" accessibilityLabel={`Usar o treino pronto ${t.nome}. ${t.sub}`} onPress={() => usarPronto(i)} hitSlop={3} style={({ pressed }) => [st.chip, st.chipPronto, pressed && { opacity: 0.8 }]}>
                        <T tam={13} peso="500">{t.nome}</T>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              {GRUPOS_SEM_APARELHO.map((g) => (
                <View key={g.grupo} style={{ gap: 8 }}>
                  <T tam={13} cor={cores.texto2}>{g.grupo}</T>
                  <View style={st.chips}>
                    {g.itens.map((b) => (
                      <Pressable key={b.nome} accessibilityRole="button" accessibilityLabel={`Adicionar ${b.nome}`} onPress={() => adicionarSem(b)} hitSlop={3} style={({ pressed }) => [st.chip, pressed && { opacity: 0.8 }]}>
                        <T tam={13} peso="400">{b.nome}</T>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <TelaCapa aberta={capaAberta} aoFechar={() => setCapaAberta(false)} nome={nome.trim() || dica} foto={foto} luz={luz} aoMudar={setFoto} />
        <Confirmacao aberta={saindo} aoFechar={() => setSaindo(false)} titulo={editando ? 'Editar treino' : 'Novo treino'} pergunta="Sair sem salvar?" frase="O que você montou aqui se perde." ficar="Continuar" confirmar="Sair" aoConfirmar={() => { setSaindo(false); aoFechar(); }} />
        {editando && aoExcluir ? <Botao tipo="perigo" icone="lixo" titulo="Excluir treino" aoPressionar={() => aoExcluir(inicial!.id)} style={{ alignSelf: 'center' }} /> : null}
      </View>
    </Janela>
  );
}

/* o nome de cada parte do formulário e, quando ajuda, uma frase */
function Parte({ titulo, frase }: { titulo: string; frase?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <T tam={16} peso="500" style={{ letterSpacing: -0.2 }}>{titulo}</T>
      {frase ? <T tam={12.5} cor={cores.texto2} style={{ marginTop: 2, lineHeight: 18 }}>{frase}</T> : null}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  rodape: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  capa: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 76, paddingHorizontal: 20, borderRadius: 24, overflow: 'hidden' },
  musculos: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  figura: { padding: 8, marginBottom: 10, borderRadius: 18, backgroundColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.05)' : cores.destaqueForte },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 99, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.fundo2 },
  chipPronto: { borderColor: cores.linha2, backgroundColor: cores.cartao2 },
  chipOn: { backgroundColor: cores.acao, borderColor: cores.acao },   // marcado: o verde de ação, como o botão principal
  exercicio: { padding: 12, borderRadius: 24, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao, gap: 14 },
  exercicioTopo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  numero: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.acao },
  remover: { width: 40, height: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  celula: { width: '48.5%', gap: 6 },
  adicionar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: cores.linha2 },
  sem: { padding: 16, borderRadius: 24, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.cartao },
  semTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
}));
