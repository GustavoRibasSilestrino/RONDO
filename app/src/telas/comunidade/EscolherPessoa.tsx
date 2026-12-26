/* Escolher uma pessoa, em tela inteira sobre a aba: começa com quem você segue e busca qualquer uma pelo nome ou pelo @. Serve para
   marcar alguém numa publicação (Compositor.tsx) e para mandar um treino concluído (CompartilharTreino.tsx). */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { buscarPessoas, lerSeguindo, type Pessoa } from '../../api/social';
import { Icone } from '../../componentes/Icone';
import { Janela } from '../../componentes/Janela';
import { T } from '../../componentes/Ui';
import { useLista } from '../../estado/lista';
import { useLoja } from '../../estado/loja';
import { cores, estilos, FONTE } from '../../tema';
import { Avatar } from './Avatar';
import { arrobaDe } from './util';

type Props = {
  aberta: boolean; aoFechar: () => void; titulo: string; subtitulo?: string; aoEscolher: (p: Pessoa) => void;
  ocupada?: number | null;   // a pessoa cujo envio está em curso: a rodinha fica na linha dela
};

export function EscolherPessoa({ aberta, aoFechar, titulo, subtitulo, aoEscolher, ocupada }: Props) {
  const { estado } = useLoja();
  const [q, setQ] = useState('');
  const [achadas, setAchadas] = useState<Pessoa[]>([]);
  const [buscando, setBuscando] = useState(false);
  const termo = q.trim().replace(/^@/, '');
  const digitou = termo.length >= 2;
  const seguindo = useLista((c) => lerSeguindo(estado.social.id, c), [estado.social.id], aberta && estado.social.id > 0);
  useEffect(() => { if (!aberta) { setQ(''); setAchadas([]); } }, [aberta]);
  useEffect(() => {
    if (!digitou) { setAchadas([]); setBuscando(false); return undefined; }
    let vivo = true;
    setBuscando(true);
    const t = setTimeout(() => {
      buscarPessoas(termo)
        .then((r) => { if (vivo) setAchadas(r.itens.filter((p) => !p.voce)); })
        .catch(() => { if (vivo) setAchadas([]); })
        .finally(() => { if (vivo) setBuscando(false); });
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [termo, digitou]);
  const lista = digitou ? achadas : seguindo.itens.filter((p) => !p.voce);
  return (
    <Janela aberta={aberta} aoFechar={aoFechar} titulo={titulo} subtitulo={subtitulo}>
      <View style={st.busca}>
        <Icone nome="busca" tamanho={18} cor={cores.texto2} />
        <TextInput value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} placeholder="Nome ou @" placeholderTextColor={cores.texto3} selectionColor={cores.destaque} accessibilityLabel="Buscar pessoa" style={st.campo} />
        {buscando ? <ActivityIndicator size="small" color={cores.texto2} /> : null}
      </View>
      {!digitou && lista.length ? <T tam={14} cor={cores.texto2} style={{ marginTop: 24, marginBottom: 4 }}>Quem você segue</T> : <View style={{ height: 12 }} />}
      {lista.map((p, i) => (
        <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ busy: ocupada === p.id }} disabled={!!ocupada} onPress={() => aoEscolher(p)}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.pessoa, i > 0 && st.divisa, (pressed || hovered) && { opacity: 0.75 }]}>
          <Avatar nome={p.nome} tamanho={44} foto={p.foto ?? undefined} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T tam={15.5} peso="400" linhas={1}>{p.nome}</T>
            <T tam={13} cor={cores.texto2} linhas={1}>@{p.arroba ?? arrobaDe(p.nome)}</T>
          </View>
          {ocupada === p.id ? <ActivityIndicator size="small" color={cores.texto} /> : <Icone nome="setaDireita" tamanho={17} cor={cores.texto3} />}
        </Pressable>
      ))}
      {!lista.length && !buscando ? (
        <T tam={14} cor={cores.texto2} centro style={{ marginTop: 28, lineHeight: 21 }}>
          {digitou ? 'Ninguém com esse nome.' : seguindo.carregando ? 'Carregando...' : 'Escreva pelo menos 2 letras do nome ou do @.'}
        </T>
      ) : null}
    </Janela>
  );
}

const st = estilos(() => StyleSheet.create({
  busca: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 18, borderRadius: 26, backgroundColor: `rgba(${cores.tinta},0.08)` },
  campo: { flex: 1, minWidth: 0, height: 52, color: cores.texto, fontSize: 16, fontFamily: FONTE['300'], outlineWidth: 0, ...({ outlineStyle: 'none' } as object), outlineColor: 'transparent' },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68 },
  divisa: { borderTopWidth: 1, borderTopColor: cores.linha },
}));
