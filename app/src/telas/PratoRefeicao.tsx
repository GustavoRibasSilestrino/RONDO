/* O prato de uma refeição (pedido do dono, 2026-12-21, com referência): a foto do prato num círculo grande no alto, os números
   da refeição numa faixa de vidro (calorias, carboidrato, gordura e proteína), os alimentos com o peso numa pílula e o botão
   grande "Registrar refeição".
   A foto vem SOZINHA pela busca de imagens: com os alimentos da refeição, o servidor procura um prato parecido (Pexels, com o
   crédito do fotógrafo embaixo). Não gostou? "Outra imagem" passa para a próxima, e "Tirar foto do prato" usa a câmera.
   Abre sozinha logo depois de adicionar um alimento, e ao tocar na foto do cartão da refeição. */
import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { buscarImagemPrato, type FotoPrato } from '../api/dieta';
import { Folha } from '../componentes/Estrutura';
import { Icone } from '../componentes/Icone';
import { T } from '../componentes/Ui';
import { useUriMidia } from '../lib/midia';
import { fmt, num } from '../lib/datas';
import { cores, estilos } from '../tema';
import type { FotoRefeicao, Refeicao } from '../tipos';

type Props = {
  aberta: boolean;
  nome: string;                        // o nome da refeição ("Almoço")
  itens: Refeicao[];                   // os alimentos registrados nela, no dia
  foto?: FotoRefeicao;                 // a foto já guardada (tirada ou escolhida na busca)
  aoFechar: () => void;
  aoEscolher: (f: FotoPrato) => void;  // guardar a foto da busca como a foto do prato
  aoFotografar: () => void;            // tirar a foto do prato
  aoAdicionar: () => void;             // adicionar mais um alimento
};

export function PratoRefeicao({ aberta, nome, itens, foto, aoFechar, aoEscolher, aoFotografar, aoAdicionar }: Props) {
  const [sugestoes, setSugestoes] = useState<FotoPrato[] | null>(null);
  const [indice, setIndice] = useState(0);
  const [buscando, setBuscando] = useState(false);
  const [semBusca, setSemBusca] = useState(false);       // a busca não está ligada no servidor (ou falhou): só a câmera
  const [trocando, setTrocando] = useState(false);       // pediu "Outra imagem" com uma foto já guardada
  const chave = itens.map((x) => x.alimento).join('|');

  /* ao abrir: sem foto guardada, já busca o prato pelos alimentos */
  useEffect(() => {
    if (!aberta) { setTrocando(false); return; }
    setIndice(0);
    if (!foto && itens.length) void buscar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, chave]);

  async function buscar() {
    if (!itens.length) return;
    setBuscando(true);
    try {
      const r = await buscarImagemPrato(itens.map((x) => x.alimento));
      setSugestoes(r.itens);
      setSemBusca(!r.itens.length);
    } catch {
      setSugestoes([]);
      setSemBusca(true);
    } finally {
      setBuscando(false);
    }
  }

  const sugestao = sugestoes?.length ? sugestoes[indice % sugestoes.length] : null;
  const mostrandoSugestao = (!foto || trocando) && !!sugestao;
  const propria = !!foto && !/^https?:\/\//.test(foto.id);
  const credito = mostrandoSugestao ? { autor: sugestao!.autor, link: sugestao!.link } : foto?.autor ? { autor: foto.autor, link: foto.link ?? 'https://www.pexels.com' } : null;

  const outra = () => {
    if (!foto || trocando) { setIndice((i) => i + 1); return; }
    setTrocando(true);
    setIndice(sugestoes?.length ? 1 : 0);
    if (!sugestoes) void buscar();
  };
  const registrar = () => {
    if (mostrandoSugestao && sugestao) aoEscolher(sugestao);
    aoFechar();
  };

  const tot = itens.reduce((t, x) => ({ kcal: t.kcal + x.kcal, c: t.c + x.c, g: t.g + x.g, p: t.p + x.p }), { kcal: 0, c: 0, g: 0, p: 0 });

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={nome}>
      <ScrollView style={{ maxHeight: 640 }} contentContainerStyle={{ paddingBottom: 4 }} showsVerticalScrollIndicator={false}>
        {/* o prato */}
        <View style={st.pratoArea}>
          <Prato id={mostrandoSugestao ? sugestao!.url : foto?.id} carregando={buscando && !mostrandoSugestao && !foto} />
          {credito ? (
            <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(credito.link); }} hitSlop={6}>
              <T tam={11.5} cor={cores.texto3} style={{ marginTop: 10 }}>Foto: {credito.autor || 'Pexels'} / Pexels</T>
            </Pressable>
          ) : null}
          <View style={st.opcoes}>
            {!semBusca && itens.length ? (
              <Opcao icone="imagem" titulo={foto && !trocando ? (propria ? 'Usar imagem da busca' : 'Outra imagem') : 'Outra imagem'} aoPressionar={outra} desligado={buscando} />
            ) : null}
            <Opcao icone="camera" titulo={propria ? 'Tirar outra foto' : 'Tirar foto do prato'} aoPressionar={aoFotografar} />
          </View>
          {semBusca && !foto ? (
            <T tam={12.5} cor={cores.texto3} style={{ marginTop: 10, textAlign: 'center' }}>Não achamos uma imagem agora. Tire a foto do seu prato.</T>
          ) : null}
        </View>

        {/* os números da refeição, na faixa de vidro */}
        <View style={st.macros}>
          {[
            { nome: 'Calorias', valor: fmt(tot.kcal), un: 'kcal' },
            { nome: 'Carboidrato', valor: num(Math.round(tot.c)), un: 'g' },
            { nome: 'Gordura', valor: num(Math.round(tot.g)), un: 'g' },
            { nome: 'Proteína', valor: num(Math.round(tot.p)), un: 'g' },
          ].map((m, i) => (
            <View key={m.nome} style={[st.macro, i > 0 && st.macroLinha]}>
              <T tam={11.5} cor={cores.texto2} linhas={1}>{m.nome}</T>
              <T tam={17} peso="500" style={{ marginTop: 3 }}>{m.valor}<T tam={12} cor={cores.texto2}> {m.un}</T></T>
            </View>
          ))}
        </View>

        {/* os alimentos */}
        <T tam={15} peso="500" style={{ marginTop: 22, marginBottom: 6 }}>Alimentos</T>
        {itens.map((x) => (
          <View key={x.id} style={st.item}>
            <T tam={14.5} linhas={2} style={{ flex: 1 }}>{x.alimento}</T>
            <View style={st.gramas}><T tam={13} peso="500">{fmt(x.gramas)} g</T></View>
          </View>
        ))}
        <Pressable accessibilityRole="button" onPress={aoAdicionar} hitSlop={6} style={st.adicionar}>
          <Icone nome="mais" tamanho={14} cor={cores.destaque2} />
          <T tam={13.5} peso="500" cor={cores.destaque2}>Adicionar alimento</T>
        </Pressable>
      </ScrollView>

      <Pressable accessibilityRole="button" onPress={registrar} style={({ pressed }) => [st.registrar, pressed && { opacity: 0.85 }]}>
        <T tam={16} peso="500" cor="#ffffff">Registrar refeição</T>
      </Pressable>
    </Folha>
  );
}

/* o círculo do prato: a foto (tirada ou da busca) ou, enquanto não há, um prato vazio com o ícone */
function Prato({ id, carregando }: { id?: string; carregando: boolean }) {
  const uri = useUriMidia(id ?? '');
  return (
    <View style={st.prato}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Foto do prato" />
      ) : (
        <View style={st.pratoVazio}>
          <Icone nome={carregando ? 'busca' : 'refeicao'} tamanho={34} cor={cores.texto3} />
          {carregando ? <T tam={12.5} cor={cores.texto3} style={{ marginTop: 8 }}>Procurando o prato...</T> : null}
        </View>
      )}
    </View>
  );
}

function Opcao({ icone, titulo, aoPressionar, desligado }: { icone: 'imagem' | 'camera'; titulo: string; aoPressionar: () => void; desligado?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={aoPressionar} disabled={desligado} hitSlop={4}
      style={({ pressed }) => [st.opcao, (pressed || desligado) && { opacity: 0.6 }]}>
      <Icone nome={icone} tamanho={16} cor={cores.texto} />
      <T tam={13.5} peso="500">{titulo}</T>
    </Pressable>
  );
}

const st = estilos(() => StyleSheet.create({
  pratoArea: { alignItems: 'center', paddingTop: 4 },
  prato: { width: 220, height: 220, borderRadius: 110, overflow: 'hidden', backgroundColor: cores.cartao2, borderWidth: 6, borderColor: `rgba(${cores.tinta},0.06)`, boxShadow: `0 24px 40px -22px ${cores.sombra}` },
  pratoVazio: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.04)` },
  macros: { flexDirection: 'row', marginTop: 22, paddingVertical: 14, borderRadius: 24, borderWidth: 1, borderColor: cores.linha2, backgroundColor: `rgba(${cores.tinta},0.05)`, ...({ backdropFilter: 'blur(16px)' } as object) },
  macro: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  macroLinha: { borderLeftWidth: 1, borderLeftColor: cores.linha },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: cores.linha },
  gramas: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: cores.cartao2, borderWidth: 1, borderColor: cores.linha2 },
  adicionar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, alignSelf: 'flex-start' },
  registrar: { marginTop: 16, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.acao },
}));
