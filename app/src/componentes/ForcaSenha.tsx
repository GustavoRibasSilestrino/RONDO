/* A barrinha da segurança em %, colada embaixo do campo da senha, e logo abaixo dela os requisitos da senha nova (cada um
   com o seu tique) (pedido do dono, 2026-11-30). A regra e os textos ficam em lib/forcaSenha.ts. Usado no cadastro (telas/Rondin.tsx), em
   "Esqueci a senha" (telas/RecuperarSenha.tsx) e em "Alterar a senha" (telas/perfil/ContaSeguranca.tsx).

   Acompanha a tela: na escura (o RONDIN) usa a paleta escura, como o CampoFlutuante. A cor da barra vai do vermelho (fraca) ao
   verde (forte); o texto ao lado diz o nível e a %, para não depender só da cor. */
import React, { useContext } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { forcaDe, nivelDe, REQUISITOS, requisitosDe, TEXTOS_SENHA } from '../lib/forcaSenha';
import { useMovimentoReduzido } from '../lib/movimento';
import { cores as coresClaras, escuro, estilos } from '../tema';
import { Icone } from './Icone';
import { EscuroContexto, T } from './Ui';

type Props = { senha: string; idioma?: 'pt' | 'en' | 'es' };

export function ForcaSenha({ senha, idioma = 'pt' }: Props) {
  const naTelaEscura = useContext(EscuroContexto);
  const cores = naTelaEscura ? escuro : coresClaras;
  const reduzido = useMovimentoReduzido();
  const tx = TEXTOS_SENHA[idioma];
  const req = requisitosDe(senha);
  const forca = forcaDe(senha);
  const nivel = nivelDe(forca);
  const corNivel = !senha ? cores.texto3 : nivel === 'fraca' ? cores.erro : nivel === 'media' ? cores.alerta : cores.bom;
  const transicao = Platform.OS === 'web' && !reduzido ? ({ transition: 'width 240ms ease-out, background-color 240ms ease-out' } as object) : null;

  return (
    <View style={st.caixa}>
      <View
        style={st.linhaBarra} accessible accessibilityRole="progressbar"
        accessibilityLabel={tx.seguranca} accessibilityValue={{ min: 0, max: 100, now: forca, text: `${tx.nivel[nivel]}, ${forca}%` }}
      >
        <View style={[st.trilho, { backgroundColor: naTelaEscura ? 'rgba(255,255,255,0.1)' : `rgba(${cores.tinta},0.1)` }]}>
          <View style={[st.barra, { width: `${forca}%`, backgroundColor: corNivel }, transicao]} />
        </View>
        <T tam={12.5} peso="500" cor={corNivel} style={st.nota}>{senha ? `${tx.nivel[nivel]} · ${forca}%` : '0%'}</T>
      </View>
      <View style={st.lista}>
        {REQUISITOS.map((r) => (
          <View key={r} style={st.item} accessible accessibilityRole="text" accessibilityLabel={`${tx.req[r]}: ${req[r] ? '✓' : '✗'}`}>
            <View style={[st.marca, { borderColor: req[r] ? cores.bom : cores.linha2 }, req[r] && { backgroundColor: cores.bom }]}>
              {req[r] ? <Icone nome="ok" tamanho={11} cor={naTelaEscura ? '#06140c' : '#ffffff'} /> : null}
            </View>
            <T tam={13} cor={req[r] ? cores.texto : cores.texto3}>{tx.req[r]}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  caixa: { gap: 12, marginTop: 2, marginBottom: 2 },
  lista: { gap: 7 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  marca: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  linhaBarra: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  trilho: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  barra: { height: 6, borderRadius: 3 },
  nota: { minWidth: 104, textAlign: 'right' },
}));
