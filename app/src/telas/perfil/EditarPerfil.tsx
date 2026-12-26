/* Editar o perfil (desde 2026-12-26, pedido do dono: tela inteira, preta, séria): a foto no centro e, embaixo, uma linha por dado, com
   o nome à esquerda e o valor à direita, separadas por um fio. Sem caixas, sem ícones coloridos. O Salvar fica no alto à direita.
   Os dados e o envio são do Perfil.tsx (estado/edicaoPerfil.ts); aqui só o desenho. A capa salva na hora, sem esperar o Salvar. */
import React from 'react';
import { Image, Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Janela } from '../../componentes/Janela';
import { T } from '../../componentes/Ui';
import type { ErrosPerfil } from '../../estado/edicaoPerfil';
import { cores, estilos, FONTE } from '../../tema';
import { Avatar } from '../comunidade/Avatar';
import type { useCapaPerfil } from './CapaPerfil';

type Props = {
  aberta: boolean; aoFechar: () => void; aoSalvar: () => void; mudou: boolean;
  nome: string; aoNome: (v: string) => void; arroba: string; aoArroba: (v: string) => void; bio: string; aoBio: (v: string) => void; limiteBio: number;
  foto: string | null; aoFoto: (origem: 'galeria' | 'camera') => void; aoTirarFoto: () => void;
  capa: ReturnType<typeof useCapaPerfil>; erros: ErrosPerfil;
};

export function EditarPerfil(p: Props) {
  return (
    <Janela aberta={p.aberta} aoFechar={p.aoFechar} titulo="Editar perfil" acao={{ titulo: 'Salvar', aoPressionar: p.aoSalvar, desligada: !p.mudou }}>
      {/* não deu para salvar: o motivo no alto, à vista assim que a tela volta */}
      {p.erros.geral ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ marginBottom: 20 }}>
          <T tam={14} centro cor={cores.erro} style={{ lineHeight: 21 }}>O perfil não foi salvo. {p.erros.geral}</T>
        </View>
      ) : null}

      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Alterar a foto do perfil" onPress={() => p.aoFoto('galeria')} style={({ pressed }) => [st.foto, pressed && { opacity: 0.8 }]}>
          <Avatar nome={p.nome || ' '} voce previa={p.foto ?? undefined} tamanho={112} semFoto={p.foto === null} />
        </Pressable>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <Acao titulo={p.foto ? 'Alterar foto' : 'Escolher foto'} aoPressionar={() => p.aoFoto('galeria')} />
          {Platform.OS !== 'web' ? <Acao titulo="Câmera" aoPressionar={() => p.aoFoto('camera')} /> : null}
          {p.foto ? <Acao apagada titulo="Remover" rotulo="Remover a foto" aoPressionar={p.aoTirarFoto} /> : null}
        </View>
      </View>

      <View style={{ marginTop: 26 }}>
        <Linha rotulo="Nome" valor={p.nome} aoMudar={p.aoNome} erro={p.erros.nome} maxLength={40} autoCapitalize="words" returnKeyType="next" autoComplete="name" />
        <Linha rotulo="Usuário" valor={p.arroba} aoMudar={p.aoArroba} erro={p.erros.arroba} maxLength={20} autoCapitalize="none" autoCorrect={false} returnKeyType="next" prefixo="@" />
        <Linha rotulo="Descrição" valor={p.bio} aoMudar={p.aoBio} maxLength={p.limiteBio} multiline placeholder="Conte quem você é" contador={`${p.bio.length}/${p.limiteBio}`} />
        <View style={[st.linha, st.divisa, { alignItems: 'center' }]}>
          <T tam={15} cor={cores.texto2} style={st.rotulo}>Capa</T>
          {p.capa.capa ? <Image source={{ uri: p.capa.capa }} resizeMode="cover" accessibilityIgnoresInvertColors style={st.capa} /> : null}
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: p.capa.capa ? 'flex-end' : 'flex-start', marginRight: -12, marginLeft: p.capa.capa ? 0 : -12 }}>
            {p.capa.enviando ? <T tam={15} cor={cores.texto2} style={{ paddingHorizontal: 12 }}>Enviando...</T> : (
              <>
                <Acao titulo={p.capa.capa ? 'Alterar' : 'Escolher imagem'} rotulo={p.capa.capa ? 'Alterar a capa' : undefined} aoPressionar={p.capa.escolher} />
                {p.capa.capa ? <Acao apagada titulo="Remover" rotulo="Remover a capa" aoPressionar={() => { void p.capa.remover(); }} /> : null}
              </>
            )}
          </View>
        </View>
      </View>
      <T tam={13} cor={cores.texto2} style={{ marginTop: 22, lineHeight: 20 }}>Idade, peso, altura e objetivo ficam em Configurações, Seus dados.</T>
    </Janela>
  );
}

function Acao({ titulo, rotulo, apagada, aoPressionar }: { titulo: string; rotulo?: string; apagada?: boolean; aoPressionar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo ?? titulo} onPress={aoPressionar} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.acao, (pressed || hovered) && { opacity: 0.65 }]}>
      <T tam={15} peso={apagada ? '300' : '500'} cor={apagada ? cores.texto2 : cores.texto}>{titulo}</T>
    </Pressable>
  );
}

function Linha({ rotulo, valor, aoMudar, erro, prefixo, contador, ...resto }: { rotulo: string; valor: string; aoMudar: (v: string) => void; erro?: string; prefixo?: string; contador?: string } & TextInputProps) {
  return (
    <View style={st.divisa}>
      <View style={st.linha}>
        <T tam={15} cor={cores.texto2} style={[st.rotulo, { paddingTop: 16 }]}>{rotulo}</T>
        {prefixo ? <T tam={16} cor={cores.texto2} style={{ paddingTop: 15 }}>{prefixo}</T> : null}
        <TextInput {...resto} value={valor} onChangeText={aoMudar} accessibilityLabel={rotulo} placeholderTextColor={cores.texto3} selectionColor={cores.destaque} style={[st.campo, resto.multiline && st.campoAlto]} />
      </View>
      {erro ? <View accessibilityRole="alert"><T tam={13} cor={cores.erro} style={st.recado}>{erro}</T></View> : null}
      {contador ? <T tam={12} cor={cores.texto2} style={[st.recado, { textAlign: 'right' }]}>{contador}</T> : null}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  foto: { borderRadius: 60, padding: 3, borderWidth: 1, borderColor: `rgba(${cores.tinta},0.28)` },
  acao: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  linha: { flexDirection: 'row', minHeight: 58, gap: 2 },
  divisa: { borderTopWidth: 1, borderTopColor: `rgba(${cores.tinta},0.12)` },
  rotulo: { width: 96 },
  campo: { flex: 1, minWidth: 0, minHeight: 58, paddingVertical: 16, color: cores.texto, fontSize: 16, lineHeight: 24, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  campoAlto: { minHeight: 104, textAlignVertical: 'top' },
  recado: { marginLeft: 98, marginBottom: 14, lineHeight: 18 },
  capa: { width: 84, height: 47, borderRadius: 10 },
}));
