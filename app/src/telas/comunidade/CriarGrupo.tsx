/* Criar clube: nome, descrição, objetivo, categoria, público ou privado e cor da capa. Quem cria já entra no clube. Grupo privado
   ganha um código de convite para compartilhar. Desde 2026-12-04 (pedido do dono: "menos cara de IA, um fundo mais bonito"):
   abre em tela inteira, por cima da aba (Janela), e, logo no início, a prévia de como o clube vai aparecer na lista
   (as peças ficam em Formulario.tsx). */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CampoFlutuante } from '../../componentes/CampoFlutuante';
import { criarClube } from '../../api/social';
import { useAviso } from '../../componentes/Estrutura';
import { Janela } from '../../componentes/Janela';
import { Icone } from '../../componentes/Icone';
import { AvisoPro, SeloPro } from '../../componentes/Pro';
import { T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { categoria, CATEGORIAS } from '../../lib/grupos';
import { cores, estilos } from '../../tema';
import type { CategoriaGrupo } from '../../tipos';
import { SITE } from '../Login';
import { BotaoCriar, Cores, Escolha, FotoCapa, Pilula, Pilulas, Previa, Rotulo, useFotoCapa } from './Formulario';

/* `categoriaInicial`: o tipo escolhido na aba Clubes, quando ainda não há nenhum clube */
export function CriarGrupo({ aberto, aoFechar, aoCriar, categoriaInicial }: { aberto: boolean; aoFechar: () => void; aoCriar: (id: number) => void; categoriaInicial?: CategoriaGrupo }) {
  const { atualizarSocial } = useLoja();
  const avisar = useAviso();
  const [enviando, setEnviando] = useState(false);
  const [pro, setPro] = useState(false);   // aviso do plano PRO
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [cat, setCat] = useState<CategoriaGrupo>('treino');
  const [privado, setPrivado] = useState(false);
  const [meta, setMeta] = useState('');
  const [cor, setCor] = useState(0);
  const [tentou, setTentou] = useState(false);
  const fotoCapa = useFotoCapa();
  useEffect(() => { if (aberto && categoriaInicial) setCat(categoriaInicial); }, [aberto, categoriaInicial]);

  const nomeLimpo = nome.trim();
  const erroNome = tentou && nomeLimpo.length < 3 ? 'Dê um nome com pelo menos 3 letras.' : '';

  const criar = async () => {
    setTentou(true);
    if (nomeLimpo.length < 3 || enviando) return;
    setEnviando(true);
    try {
      const foto = await fotoCapa.enviar();   // a foto só sobe agora, na hora de criar
      const clube = await criarClube({ nome: nomeLimpo, descricao: descricao.trim(), categoria: cat, privado, cor, meta: meta.trim() || undefined, foto });
      fotoCapa.limpar();
      void atualizarSocial(true);
      setNome(''); setDescricao(''); setCat('treino'); setPrivado(false); setMeta(''); setCor(0); setTentou(false);
      aoCriar(clube.id);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não foi possível criar o clube agora.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Janela aberta={aberto} aoFechar={aoFechar} titulo="Criar clube" subtitulo="Junte quem treina com você num lugar só.">
      <Previa cor={cor} cat={cat} foto={fotoCapa.uri} nome={nomeLimpo} vazio="Nome do clube" resumo={`${privado ? 'Privado' : 'Público'} · ${categoria(cat).nome}${meta.trim() ? ` · ${meta.trim()}` : ''}`} />

      <View style={{ gap: 12 }}>
        <CampoFlutuante rotulo="Nome do clube" icone="grupo" value={nome} onChangeText={setNome} maxLength={40} erro={erroNome} returnKeyType="next" />
        <CampoFlutuante rotulo="Descrição (opcional)" value={descricao} onChangeText={setDescricao} maxLength={160} multiline />
        <CampoFlutuante rotulo="Meta ou objetivo (opcional)" value={meta} onChangeText={setMeta} maxLength={70} returnKeyType="done" />
      </View>

      <Rotulo>Categoria</Rotulo>
      <Pilulas>
        {CATEGORIAS.map((c) => <Pilula key={c.id} ativo={c.id === cat} icone={c.icone} aoPressionar={() => setCat(c.id)}>{c.nome}</Pilula>)}
      </Pilulas>

      <Rotulo>Quem pode entrar</Rotulo>
      <Escolha<'publico' | 'privado'> valor={privado ? 'privado' : 'publico'} aoMudar={(v) => setPrivado(v === 'privado')}
        opcoes={[{ valor: 'publico', nome: 'Público', icone: 'grupo' }, { valor: 'privado', nome: 'Privado', icone: 'cadeado' }]} />
      <T tam={12.5} cor={cores.texto3} style={{ marginTop: 8, lineHeight: 18 }}>
        {privado ? 'Só entra quem tem o código de convite, que aparece na página do clube.' : 'Qualquer pessoa da comunidade pode entrar.'}
      </T>

      <Rotulo>Foto de capa</Rotulo>
      <FotoCapa uri={fotoCapa.uri} cor={cor} cat={cat} aoEscolher={fotoCapa.escolher} aoTirar={fotoCapa.tirar} />

      <Rotulo>Cor da capa</Rotulo>
      <Cores valor={cor} aoMudar={setCor} />

      <Pressable accessibilityRole="button" accessibilityLabel="Clube em destaque, recurso PRO" onPress={() => setPro(true)}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.destaque, (pressed || hovered) && { opacity: 0.85 }]}>
        <Icone nome="estrela" tamanho={20} cor={cores.destaque2} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T tam={14.5} peso="500">Clube em destaque</T>
            <SeloPro />
          </View>
          <T tam={12.5} cor={cores.texto2} style={{ marginTop: 2, lineHeight: 17 }}>Aparece no topo da busca de clubes.</T>
        </View>
        <Icone nome="cadeado" tamanho={17} cor={cores.texto2} />
      </Pressable>
      <AvisoPro aberto={pro} aoFechar={() => setPro(false)} recurso="Clube em destaque" site={SITE} />

      <BotaoCriar titulo="Criar clube" aoPressionar={criar} carregando={enviando} style={{ marginTop: 24 }} />
    </Janela>
  );
}

const st = estilos(() => StyleSheet.create({
  destaque: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24, padding: 14, borderRadius: 18, backgroundColor: cores.tinta === '255,255,255' ? 'rgba(255,255,255,0.045)' : cores.fundo2 },
}));
