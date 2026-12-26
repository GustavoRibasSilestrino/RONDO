/* Aba Ranking (desde 2026-12-26 em pódio, pedido do dono, com referência): os três primeiros da semana em cima de blocos, com a foto num
   anel, o nome e os pontos; embaixo, os outros, num painel. Compara a pessoa com quem ela segue (GET /social/ranking), pelos pontos
   de constância da semana: nunca peso perdido nem aparência. Um lugar sem ninguém aparece vazio, e não com gente inventada.
   Os pontos da própria pessoa são os do aparelho, que são os mais novos. Quem desliga "Aparecer no ranking" (Configurações,
   Privacidade) não entra na lista dos outros. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { lerRanking, type LinhaRanking, type Pessoa } from '../../api/social';
import { Icone } from '../../componentes/Icone';
import { Botao, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { pontosSemana } from '../../lib/calc';
import { diaDaSemana, fmt } from '../../lib/datas';
import { cores, estilos } from '../../tema';
import { Avatar } from './Avatar';

const REGRAS = [{ nome: 'Treino', pontos: 30 }, { nome: 'Três refeições', pontos: 20 }, { nome: 'Check-in', pontos: 10 }, { nome: 'Meta de água', pontos: 5 }];
const TAMPA = 16;   // a parte de cima do bloco, em perspectiva

export function Ranking({ aoAbrirPerfil, aoBuscar }: { aoAbrirPerfil: (p: Pessoa) => void; aoBuscar: () => void }) {
  const { estado, versaoSocial } = useLoja();
  const [linhas, setLinhas] = useState<LinhaRanking[] | null>(null);
  const [erro, setErro] = useState('');
  const [vez, setVez] = useState(0);
  const [largura, setLargura] = useState(0);
  const agora = new Date();
  const meus = pontosSemana(estado, agora);
  useEffect(() => {
    let vivo = true;
    setErro('');
    lerRanking().then((r) => { if (vivo) setLinhas(r.itens); }).catch((e) => { if (vivo) { setLinhas((l) => l ?? []); setErro(e instanceof Error ? e.message : 'Não foi possível carregar o ranking agora.'); } });
    return () => { vivo = false; };
  }, [versaoSocial, vez]);

  const fora = !!estado.perfil.foraDoRanking;
  const eu: LinhaRanking = { pontos: meus, pessoa: { id: estado.social.id, nome: estado.usuario?.nome ?? 'Você', arroba: null, selo: null, verificado: false, seguindo: false, voce: true, foto: estado.usuario?.foto } };
  const todos = [...(linhas ?? []).filter((x) => !x.pessoa.voce), ...(fora ? [] : [eu])].sort((a, b) => b.pontos - a.pontos || Number(b.pessoa.voce) - Number(a.pessoa.voce));
  const resto = todos.slice(3);
  const faltam = 7 - diaDaSemana(agora);

  return (
    <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      <T tam={30} peso="200" centro style={{ lineHeight: 38 }}>Ranking da semana</T>
      <T tam={14} centro cor={cores.texto2} style={{ marginTop: 4 }}>{faltam === 1 ? 'Pontos de constância. Último dia: amanhã começa de novo.' : `Pontos de constância. Faltam ${faltam} dias para fechar.`}</T>

      {largura > 0 ? <Podio tres={[todos[0], todos[1], todos[2]]} largura={Math.min(largura, 460)} aoAbrirPerfil={aoAbrirPerfil} aoBuscar={aoBuscar} /> : <View style={{ height: 372 }} />}

      {erro ? (
        <View style={[st.painel, { alignItems: 'center', paddingVertical: 18 }]} accessibilityRole="alert">
          <T tam={14} centro style={{ lineHeight: 21 }}>{erro}</T>
          <Botao pequeno tipo="fantasma" titulo="Tentar de novo" aoPressionar={() => setVez((n) => n + 1)} style={{ marginTop: 12 }} />
        </View>
      ) : resto.length ? (
        <View style={st.painel}>
          {resto.map((x, i) => (
            <Pressable key={x.pessoa.id} accessibilityRole="button" accessibilityLabel={`${i + 4}º lugar, ${x.pessoa.voce ? 'você' : x.pessoa.nome}, ${x.pontos} pontos`} onPress={() => aoAbrirPerfil(x.pessoa)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.linha, x.pessoa.voce && st.minha, (pressed || hovered) && { opacity: 0.8 }]}>
              <T tam={15} peso="400" cor={cores.texto2} centro style={{ width: 26 }}>{i + 4}</T>
              <Avatar nome={x.pessoa.nome} voce={x.pessoa.voce} tamanho={42} foto={x.pessoa.foto ?? undefined} />
              <T tam={15.5} peso={x.pessoa.voce ? '500' : '400'} linhas={1} style={{ flex: 1 }}>{x.pessoa.voce ? 'Você' : x.pessoa.nome}</T>
              <T tam={15.5} peso="400">{fmt(x.pontos)}</T>
            </Pressable>
          ))}
        </View>
      ) : linhas && todos.length < 3 ? (
        <View style={[st.painel, { alignItems: 'center', padding: 20 }]}>
          <T tam={15} centro style={{ lineHeight: 22 }}>O pódio compara você com quem você segue.</T>
          <Botao pequeno titulo="Procurar pessoas" aoPressionar={aoBuscar} style={{ marginTop: 14 }} />
        </View>
      ) : null}
      {fora ? <T tam={13} centro cor={cores.texto2} style={{ marginTop: 14, lineHeight: 19 }}>Você está fora do ranking. Dá para voltar em Configurações, Privacidade.</T> : null}

      <T tam={16} peso="500" style={{ marginTop: 28, letterSpacing: -0.2 }}>Como somar</T>
      <T tam={14} cor={cores.texto2} style={{ marginTop: 4, lineHeight: 21 }}>Vale a constância de cada dia. Peso e aparência nunca contam.</T>
      <View style={{ marginTop: 8 }}>
        {REGRAS.map((r, i) => (
          <View key={r.nome} style={[st.regra, i > 0 && { borderTopWidth: 1, borderTopColor: cores.linha }]}>
            <T tam={15} style={{ flex: 1 }}>{r.nome}</T>
            <T tam={15} peso="500">+{r.pontos}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

/* o pódio: o segundo à esquerda, o primeiro no meio (mais alto) e o terceiro à direita */
function Podio({ tres, largura, aoAbrirPerfil, aoBuscar }: { tres: (LinhaRanking | undefined)[]; largura: number; aoAbrirPerfil: (p: Pessoa) => void; aoBuscar: () => void }) {
  const col = largura / 3;
  const lugares = [{ n: 2, alto: 132, foto: 64 }, { n: 1, alto: 180, foto: 82 }, { n: 3, alto: 100, foto: 64 }];
  return (
    <View style={{ width: largura, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', marginTop: 22, height: 350 }}>
      {lugares.map(({ n, alto, foto }) => {
        const x = tres[n - 1];
        return (
          <Pressable key={n} accessibilityRole="button" onPress={() => (x ? aoAbrirPerfil(x.pessoa) : aoBuscar())}
            accessibilityLabel={x ? `${n}º lugar, ${x.pessoa.voce ? 'você' : x.pessoa.nome}, ${x.pontos} pontos` : `${n}º lugar vazio. Procurar pessoas para seguir`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ width: col, alignItems: 'center' }, (pressed || hovered) && { opacity: 0.86 }]}>
            {x ? (
              <View style={[st.anel, { borderRadius: foto, borderColor: n === 1 ? '#4ade80' : 'rgba(74,222,128,0.5)' }]}>
                <Avatar nome={x.pessoa.nome} voce={x.pessoa.voce} tamanho={foto} foto={x.pessoa.foto ?? undefined} />
              </View>
            ) : (
              <View style={[st.vago, { width: foto + 10, height: foto + 10, borderRadius: foto }]}><Icone nome="mais" tamanho={20} cor={cores.texto2} /></View>
            )}
            <T tam={14} peso="400" centro linhas={1} cor={x ? cores.texto : cores.texto2} style={{ marginTop: 8, width: col - 8 }}>{x ? (x.pessoa.voce ? 'Você' : x.pessoa.nome.split(' ')[0]) : 'Vago'}</T>
            <T tam={n === 1 ? 24 : 19} peso="300" centro style={{ marginBottom: 10, lineHeight: n === 1 ? 30 : 25, opacity: x ? 1 : 0 }}>{fmt(x?.pontos ?? 0)}</T>
            <Bloco n={n} largura={col} alto={alto} />
          </Pressable>
        );
      })}
    </View>
  );
}

/* um bloco do pódio: a tampa em perspectiva, mais clara, e a frente que se apaga para baixo, com o número do lugar */
function Bloco({ n, largura: w, alto }: { n: number; largura: number; alto: number }) {
  const primeiro = n === 1;
  const frente = primeiro ? '#1a8f47' : '#14532d';
  const recuo = 12;
  /* os de lado mostram a tampa virada para o do meio */
  const tampa = primeiro ? `M${recuo} 0H${w - recuo}L${w} ${TAMPA}H0Z` : n === 2 ? `M${recuo * 1.6} 0H${w}V${TAMPA}H0Z` : `M0 0H${w - recuo * 1.6}L${w} ${TAMPA}H0Z`;
  return (
    <View style={{ width: w, height: alto }}>
      <Svg width={w} height={alto}>
        <Defs>
          <LinearGradient id={`frente${n}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={frente} stopOpacity={1} />
            <Stop offset="1" stopColor={frente} stopOpacity={0.12} />
          </LinearGradient>
        </Defs>
        <Path d={tampa} fill={primeiro ? '#4ade80' : '#2f8f54'} />
        <Rect x={0} y={TAMPA} width={w} height={alto - TAMPA} fill={`url(#frente${n})`} />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: TAMPA + (primeiro ? 14 : 8), alignItems: 'center' }}>
        <T tam={primeiro ? 68 : 48} peso="200" cor="#ffffff" style={{ lineHeight: primeiro ? 78 : 56 }}>{n}</T>
      </View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  anel: { padding: 3, borderWidth: 2 },
  vago: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: cores.linha2 },
  painel: { padding: 8, borderRadius: 28, backgroundColor: cores.cartao },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingLeft: 8, paddingRight: 16, borderRadius: 22 },
  minha: { backgroundColor: 'rgba(34,197,94,0.16)' },
  regra: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
}));
