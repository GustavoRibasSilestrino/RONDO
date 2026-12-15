/* As peças das janelas de criar clube e criar desafio (desde 2026-12-04, pedido do dono: "menos cara de IA, um fundo mais bonito").
   As duas janelas abrem com a ilustração em pixel art no alto (Janela, `imagem`), e aqui ficam as partes que elas dividem:
   - Rotulo: o nome de cada parte, na letra de pixel, num branco esverdeado;
   - Previa: como o clube ou o desafio vai aparecer na lista (a capinha com a cor escolhida, o nome e o resumo), que muda enquanto
     a pessoa digita;
   - Pilula: as opções de toque (categoria, começa, dura), em vidro leve com um fio de luz em cima; a escolhida fica num verde
     em degradê, com brilho, e dá um leve salto ao toque;
   - Escolha: duas opções lado a lado (público ou privado), no mesmo desenho;
   - Cores: as seis cores da capa, cada uma com o degradê de verdade e o nome embaixo da escolhida;
   - BotaoCriar: o botão de criar, largo, em verde com degradê e a letra de pixel;
   - FotoCapa e useFotoCapa (no mesmo dia, pedido do dono: "colocar foto de capa no clube, no desafio também"): a capa larga,
     com o botão de escolher uma foto da galeria (só foto, desde 2026-12-15), e os de trocar e tirar quando já há uma. A foto só sobe para o
     servidor na hora de criar (useFotoCapa.enviar): quem escolhe e desiste não deixa arquivo sobrando lá. */
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icone, type NomeIcone } from '../../componentes/Icone';
import { useAviso } from '../../componentes/Estrutura';
import { T } from '../../componentes/Ui';
import { enviarMidia, escolherCapa, removerMidia, useUriMidia } from '../../lib/midia';
import { CORES_GRUPO, NOMES_CORES } from '../../lib/grupos';
import { cores, estilos, VERDE } from '../../tema';
import type { CategoriaGrupo, Midia } from '../../tipos';
import { Capa } from './Capa';

const escuro = () => cores.tinta === '255,255,255';
const VERDE_DEGRADE = ['#22c55e', '#15803d'] as const;   // o verde das opções escolhidas e do botão de criar
/* o fio de luz em cima (no navegador, uma sombra interna; no celular, a borda clara faz o papel) */
const luz = (forte: boolean): object => (Platform.OS === 'web'
  ? { boxShadow: forte ? 'inset 0 1px 0 rgba(255,255,255,0.35), 0 8px 18px -10px rgba(22,163,74,0.9)' : 'inset 0 1px 0 rgba(255,255,255,0.09)' }
  : forte ? { shadowColor: '#16a34a', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 } : {});

export function Rotulo({ children, primeiro }: { children: string; primeiro?: boolean }) {
  return <T pixel tam={13} peso="400" cor={escuro() ? 'rgba(220,252,231,0.78)' : cores.texto2} style={{ marginTop: primeiro ? 4 : 24, marginBottom: 10 }}>{children}</T>;
}

/* a foto de capa escolhida no aparelho: escolher, tirar e, na hora de criar, enviar (devolve o endereço no servidor, ou
   undefined sem foto). Depois de enviada ela guarda o endereço: tentar criar de novo não sobe o arquivo outra vez. */
export function useFotoCapa() {
  const avisar = useAviso();
  const [midia, setMidia] = useState<Midia | null>(null);
  const uri = useUriMidia(midia?.id ?? '', midia?.url);
  const largar = (m: Midia | null) => { if (m) removerMidia([m.id]); };
  const escolher = async () => {
    try {
      const m = await escolherCapa();
      if (!m) return;
      largar(midia);
      setMidia(m);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível abrir a galeria agora.');
    }
  };
  const tirar = () => { largar(midia); setMidia(null); };
  const enviar = async (): Promise<string | undefined> => {
    if (!midia) return undefined;
    const enviada = await enviarMidia(midia);
    setMidia(enviada);
    return enviada.url;
  };
  return { uri: midia ? uri : null, escolher, tirar, enviar, limpar: tirar };
}

export function FotoCapa({ uri, cor, cat, icone, aoEscolher, aoTirar }: { uri: string | null; cor: number; cat?: CategoriaGrupo; icone?: NomeIcone; aoEscolher: () => void; aoTirar: () => void }) {
  return (
    <View>
      <Capa cor={cor} cat={cat} icone={icone} foto={uri} altura={118} raio={20}>
        <View style={[st.fotoAcoes, !uri && st.fotoAcoesMeio]}>
          <Pressable accessibilityRole="button" accessibilityLabel={uri ? 'Trocar a foto de capa' : 'Escolher uma foto de capa'} onPress={aoEscolher}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fotoBotao, (pressed || hovered) && { backgroundColor: 'rgba(0,0,0,0.62)' }]}>
            <View><Icone nome="imagem" tamanho={16} cor="#ffffff" /></View>
            <T tam={13.5} peso="500" cor="#ffffff">{uri ? 'Trocar' : 'Escolher foto'}</T>
          </Pressable>
          {uri ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Tirar a foto de capa" onPress={aoTirar}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.fotoBotao, (pressed || hovered) && { backgroundColor: 'rgba(0,0,0,0.62)' }]}>
              <View><Icone nome="lixo" tamanho={16} cor="#ffffff" /></View>
              <T tam={13.5} peso="500" cor="#ffffff">Tirar</T>
            </Pressable>
          ) : null}
        </View>
      </Capa>
      <T tam={12.5} cor={cores.texto3} style={{ marginTop: 8, lineHeight: 18 }}>
        {uri ? 'É assim que a capa vai aparecer.' : 'Opcional: uma foto. Sem foto, a capa fica na cor escolhida.'}
      </T>
    </View>
  );
}

export function Previa({ cor, cat, icone, foto, nome, vazio, resumo }: { cor: number; cat?: CategoriaGrupo; icone?: NomeIcone; foto?: string | null; nome: string; vazio: string; resumo: string }) {
  return (
    <View style={st.previa} accessibilityLabel={`Prévia: ${nome || vazio}, ${resumo}`}>
      <View style={st.previaCapa}><Capa cor={cor} cat={cat} icone={icone} foto={foto} altura={56} raio={14} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T tam={16.5} peso="500" linhas={1} cor={nome ? cores.texto : cores.texto3}>{nome || vazio}</T>
        <T tam={12.5} cor={cores.texto2} linhas={1} style={{ marginTop: 2 }}>{resumo}</T>
      </View>
    </View>
  );
}

export function Pilula({ ativo, aoPressionar, icone, larga, children }: { ativo: boolean; aoPressionar: () => void; icone?: NomeIcone; larga?: boolean; children: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: ativo }} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.pilula, larga && st.larga, luz(ativo), !ativo && (pressed || hovered) && st.pilulaSobre, pressed && { transform: [{ scale: 0.96 }] }]}>
      {ativo ? <LinearGradient colors={VERDE_DEGRADE} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, st.pilulaVerde]} /> : null}
      {icone ? <View><Icone nome={icone} tamanho={16} cor={ativo ? '#ffffff' : cores.texto2} /></View> : null}   {/* numa View: senão o verde (por cima, no navegador) cobre o ícone */}
      <T tam={13.5} peso={ativo ? '500' : '400'} cor={ativo ? '#ffffff' : cores.texto}>{children}</T>
    </Pressable>
  );
}

/* duas opções lado a lado, cada uma com a metade da largura */
export function Escolha<V extends string>({ opcoes, valor, aoMudar }: { opcoes: { valor: V; nome: string; icone?: NomeIcone }[]; valor: V; aoMudar: (v: V) => void }) {
  return (
    <View style={st.escolha}>
      {opcoes.map((o) => <Pilula key={o.valor} larga ativo={o.valor === valor} icone={o.icone} aoPressionar={() => aoMudar(o.valor)}>{o.nome}</Pilula>)}
    </View>
  );
}

export function BotaoCriar({ titulo, aoPressionar, carregando, style }: { titulo: string; aoPressionar: () => void; carregando?: boolean; style?: object }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ busy: !!carregando, disabled: !!carregando }} disabled={carregando} onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.criar, luz(true), (hovered && !pressed) && { opacity: 0.94 }, pressed && { transform: [{ scale: 0.98 }] }, style]}>
      <LinearGradient colors={VERDE_DEGRADE} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 999 }]} />
      <View>{carregando ? <ActivityIndicator size="small" color="#ffffff" /> : <Icone nome="mais" tamanho={19} cor="#ffffff" />}</View>
      <T pixel tam={16} peso="500" cor="#ffffff">{carregando ? 'Criando...' : titulo}</T>
    </Pressable>
  );
}

/* `linha`: todas numa linha só, com a mesma largura (os atalhos de dia e de duração); sem ela, quebram de linha (as categorias) */
export function Pilulas({ children, linha }: { children: React.ReactNode; linha?: boolean }) {
  return <View style={linha ? st.escolha : st.pilulas}>{children}</View>;
}

export function Cores({ valor, aoMudar }: { valor: number; aoMudar: (i: number) => void }) {
  return (
    <View>
      <View style={st.cores}>
        {CORES_GRUPO.map((par, i) => {
          const ativo = i === valor;
          return (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Cor ${NOMES_CORES[i]}`} accessibilityState={{ selected: ativo }} onPress={() => aoMudar(i)}
              style={[st.amostra, ativo && st.amostraAtiva]}>
              <LinearGradient colors={[par[0], par[1]]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={st.amostraCor}>
                {ativo ? <Icone nome="ok" tamanho={18} cor="#ffffff" /> : null}
              </LinearGradient>
            </Pressable>
          );
        })}
      </View>
      <T tam={12.5} cor={cores.texto3} style={{ marginTop: 8 }}>{NOMES_CORES[valor]}</T>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  previa: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, paddingRight: 14, marginBottom: 18, borderRadius: 20,
    backgroundColor: escuro() ? 'rgba(255,255,255,0.045)' : cores.fundo2,
  },
  previaCapa: { width: 56 },
  /* os botões sobre a capa: no meio quando ainda não há foto; no canto de baixo quando há (para a foto aparecer) */
  fotoAcoes: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', gap: 8 },
  fotoAcoesMeio: { left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  fotoBotao: {
    flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 16, borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pilula: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 42, paddingHorizontal: 16, borderRadius: 999,
    backgroundColor: escuro() ? 'rgba(255,255,255,0.055)' : cores.fundo2, borderWidth: 1, borderColor: escuro() ? 'rgba(255,255,255,0.08)' : cores.linha,
  },
  larga: { flex: 1, paddingHorizontal: 6 },
  pilulaSobre: { backgroundColor: escuro() ? 'rgba(255,255,255,0.1)' : cores.cartao2 },
  pilulaVerde: { borderRadius: 999, margin: -1, borderWidth: 1, borderColor: 'rgba(134,239,172,0.45)' },
  escolha: { flexDirection: 'row', gap: 8 },
  criar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, borderRadius: 999, overflow: 'hidden', backgroundColor: VERDE.botao },
  cores: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },   // as seis numa linha só, até em celular pequeno
  /* o anel da escolhida fica por fora, com um vão escuro entre ele e a cor */
  amostra: { width: 44, height: 44, borderRadius: 22, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  amostraAtiva: { borderColor: escuro() ? '#ffffff' : cores.texto },
  amostraCor: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
}));
