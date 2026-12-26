/* Quem está num clube, numa janela no meio da tela (2026-12-26): tocar na pessoa abre o perfil dela. O servidor manda os 50
   primeiros, na ordem em que entraram. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { lerMembros, type Clube, type Pessoa } from '../../api/social';
import { Janela } from '../../componentes/Janela';
import { Icone } from '../../componentes/Icone';
import { T } from '../../componentes/Ui';
import { cores, estilos } from '../../tema';
import { Avatar } from './Avatar';

const LIMITE = 50;

export function MembrosClube({ clube, aberta, aoFechar, aoAbrirPerfil }: { clube: Clube; aberta: boolean; aoFechar: () => void; aoAbrirPerfil?: (p: Pessoa) => void }) {
  const [lista, setLista] = useState<Pessoa[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!aberta) return undefined;
    let vivo = true;
    setErro('');
    setLista(null);
    lerMembros(clube.id, LIMITE).then((r) => { if (vivo) setLista(r.itens); }).catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar agora.'); });
    return () => { vivo = false; };
  }, [aberta, clube.id]);

  return (
    <Janela aberta={aberta} aoFechar={aoFechar} titulo="Membros" subtitulo={clube.nome}>
      {lista ? (
        <View>
          {lista.map((p, i) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Abrir o perfil de ${p.nome}`} disabled={!aoAbrirPerfil} onPress={() => { aoFechar(); aoAbrirPerfil?.(p); }}
              style={({ pressed }) => [st.pessoa, i > 0 && st.divisa, pressed && { opacity: 0.7 }]}>
              <Avatar nome={p.nome} voce={p.voce} tamanho={42} foto={p.foto ?? undefined} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T tam={15} peso="400" linhas={1}>{p.voce ? 'Você' : p.nome}</T>
                {p.arroba ? <T tam={12.5} cor={cores.texto2} linhas={1}>@{p.arroba}</T> : null}
              </View>
              {aoAbrirPerfil ? <Icone nome="setaDireita" tamanho={17} cor={cores.texto3} /> : null}
            </Pressable>
          ))}
          {clube.membros > lista.length ? <T tam={12.5} cor={cores.texto2} centro style={{ marginTop: 12 }}>Os {lista.length} primeiros a entrar.</T> : null}
        </View>
      ) : <T tam={14} cor={cores.texto2} centro style={{ paddingVertical: 24 }}>{erro || 'Carregando...'}</T>}
    </Janela>
  );
}

const st = estilos(() => StyleSheet.create({
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 62 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
}));
