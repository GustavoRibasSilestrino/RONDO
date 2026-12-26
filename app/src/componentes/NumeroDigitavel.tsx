/* Um número que se toca e se digita pelo teclado do celular (2026-12-26, pedido do dono: a carga de cada série "ao invés de só
   ser no mais e no menos"). Abre o teclado de números com o campo limpo e o valor de agora em cinza, no lugar: é só escrever.
   (Não depende de selecionar o texto: no celular a seleção às vezes não pega, e "62" virava "6220".) Aceita vírgula ou ponto. O valor vai sendo guardado enquanto a pessoa digita (se ela tocar em Salvar sem sair do campo, nada se perde); ao sair,
   ele é trazido para dentro do mínimo e do máximo, e um campo deixado vazio volta ao que era.
   `aoMudar(valor, digitando)`: `digitando` é true no meio da digitação ("1" a caminho de "12"), quando ainda não vale a pena
   ajustar outros campos a partir deste. */
import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { cores, estilos, FONTE } from '../tema';

const ler = (t: string): number | null => {
  const limpo = t.replace(',', '.');
  return /\d/.test(limpo) && Number.isFinite(Number(limpo)) ? Number(limpo) : null;
};
const escrever = (n: number): string => String(n).replace('.', ',');

type Props = {
  valor: number;
  aoMudar: (v: number, digitando: boolean) => void;
  min: number; max: number;
  casas?: number;          // casas depois da vírgula (0: só inteiros)
  unidade?: string;        // "kg", "reps": embaixo do número
  rotulo: string;          // para o leitor de tela
  formato?: (n: number) => string;
  tam?: number;            // 16 ou mais: abaixo disso o iPhone dá zoom ao tocar
};

export function NumeroDigitavel({ valor, aoMudar, min, max, casas = 0, unidade, rotulo, formato, tam = 17 }: Props) {
  const [rascunho, setRascunho] = useState<string | null>(null);   // o que está escrito agora; null = fora do campo
  const mexeu = useRef(false);
  const antes = useRef(valor);   // o valor de quando a pessoa tocou: aparece em cinza e volta se ela apagar tudo
  const foco = rascunho !== null;

  const digitar = (t: string) => {
    const [inteiro, ...resto] = t.replace(/\./g, ',').replace(/[^\d,]/g, '').split(',');
    const texto = casas && resto.length ? `${inteiro},${resto.join('').slice(0, casas)}` : inteiro;
    mexeu.current = true;
    setRascunho(texto);
    const n = ler(texto);
    if (n === null) aoMudar(antes.current, true);
    else if (n >= min && n <= max) aoMudar(n, true);
  };
  const sair = () => {
    const n = ler(rascunho ?? '');
    setRascunho(null);
    if (mexeu.current) aoMudar(n === null ? antes.current : Math.min(max, Math.max(min, n)), false);
    mexeu.current = false;
  };

  return (
    <View style={[st.caixa, foco && st.caixaFoco]}>
      <TextInput
        value={rascunho ?? (formato ?? escrever)(valor)}
        placeholder={foco ? (formato ?? escrever)(antes.current) : undefined}
        placeholderTextColor={cores.placeholder}
        onFocus={() => { mexeu.current = false; antes.current = valor; setRascunho(''); }}
        onBlur={sair}
        onChangeText={digitar}
        keyboardType={casas ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        maxLength={6}
        autoCorrect={false}
        selectionColor={cores.acao}
        accessibilityLabel={`${rotulo}${unidade ? `, em ${unidade}` : ''}. Toque para digitar`}
        style={[st.campo, { fontSize: tam }, unidade ? st.comUnidade : null]}
      />
      {unidade ? <Text pointerEvents="none" style={st.unidade}>{unidade}</Text> : null}
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  /* o fundo um tom mais claro mostra que ali se escreve; em foco, a borda verde */
  caixa: { flex: 1, minWidth: 0, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: `rgba(${cores.tinta},0.07)` },
  caixaFoco: { borderColor: cores.acao, backgroundColor: `rgba(${cores.tinta},0.03)` },
  campo: {
    width: '100%', height: '100%', padding: 0, textAlign: 'center', color: cores.texto, fontFamily: FONTE['500'],
    outlineWidth: 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', cursor: 'text' } as object) : null),
  },
  comUnidade: { paddingBottom: 13 },
  unidade: { position: 'absolute', left: 0, right: 0, bottom: 3, textAlign: 'center', fontSize: 10.5, lineHeight: 13, color: cores.texto2, fontFamily: FONTE['400'] },
}));
