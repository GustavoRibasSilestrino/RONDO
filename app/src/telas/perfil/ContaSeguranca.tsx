/* Conta e segurança, dentro das Configurações do perfil: e-mail da conta (com a troca, desde 2026-12-01), alterar a senha e a
   verificação em duas etapas (DoisFatores.tsx).
   Sair da conta e apagar a conta continuam logo abaixo, na própria tela de Configurações. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { alterarSenha, confirmarTrocaEmail, pedirTrocaEmail, validarNovaSenha } from '../../api/seguranca';
import { emailValido } from '../../lib/rondinRoteiro';
import { CampoFlutuante } from '../../componentes/CampoFlutuante';
import { Folha, useAviso } from '../../componentes/Estrutura';
import { ForcaSenha } from '../../componentes/ForcaSenha';
import { Icone, NomeIcone } from '../../componentes/Icone';
import { Botao, T } from '../../componentes/Ui';
import { useLoja } from '../../estado/loja';
import { cores, estilos } from '../../tema';
import { DoisFatores } from './DoisFatores';

function Linha({ icone, titulo, sub, direita, aoPressionar }: { icone: NomeIcone; titulo: string; sub: string; direita?: React.ReactNode; aoPressionar?: () => void }) {
  return (
    <Pressable accessibilityRole={aoPressionar ? 'button' : 'text'} accessibilityLabel={titulo} disabled={!aoPressionar} onPress={aoPressionar} style={({ pressed }) => [st.linha, pressed && { opacity: 0.85 }]}>
      <View style={st.icone}><Icone nome={icone} tamanho={20} cor="#ffffff" /></View>
      <View style={{ flex: 1 }}>
        <T tam={15} peso="500">{titulo}</T>
        <T tam={12.5} style={{ marginTop: 1, opacity: 0.85 }} linhas={1}>{sub}</T>
      </View>
      {direita ?? (aoPressionar ? <Icone nome="setaDireita" tamanho={18} cor={cores.texto3} /> : null)}
    </Pressable>
  );
}

/* trocar o e-mail: o e-mail novo e a senha (e o código da 2FA, se o servidor pedir) → o código que chegou no e-mail novo */
function TrocarEmail({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const { estado, commit } = useLoja();
  const avisar = useAviso();
  const [etapa, setEtapa] = useState<'pedir' | 'confirmar'>('pedir');
  const [novo, setNovo] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo2f, setCodigo2f] = useState('');
  const [pede2f, setPede2f] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  React.useEffect(() => {
    if (aberta) { setEtapa('pedir'); setNovo(''); setSenha(''); setCodigo2f(''); setPede2f(false); setCodigo(''); setErro(''); }
  }, [aberta]);

  const pedir = async () => {
    if (!emailValido(novo)) { setErro('Digite um e-mail válido.'); return; }
    if (novo.trim().toLowerCase() === (estado.usuario?.email ?? '').toLowerCase()) { setErro('Esse já é o e-mail da sua conta.'); return; }
    if (!senha) { setErro('Digite a sua senha atual.'); return; }
    setEnviando(true); setErro('');
    try {
      await pedirTrocaEmail(novo, senha, pede2f ? codigo2f : undefined);
      setEtapa('confirmar');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não foi possível pedir a troca agora.';
      if (/autenticador/i.test(msg)) setPede2f(true);
      setErro(msg);
    } finally {
      setEnviando(false);
    }
  };

  const confirmar = async () => {
    if (!/^\d{6}$/.test(codigo.trim())) { setErro('O código tem 6 números.'); return; }
    setEnviando(true); setErro('');
    try {
      const r = await confirmarTrocaEmail(codigo);
      commit((e) => { if (e.usuario) e.usuario.email = r.email; });
      aoFechar();
      avisar('E-mail alterado.');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível confirmar agora.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Trocar o e-mail">
      {etapa === 'pedir' ? (
        <>
          <T tam={13.5} style={{ lineHeight: 20, marginBottom: 14, opacity: 0.85 }}>
            Você continua com a mesma conta, o mesmo @ e tudo o que já tem. Vamos mandar um código para o e-mail novo, para
            confirmar que ele é seu.
          </T>
          <CampoFlutuante rotulo="E-mail novo" icone="email" value={novo} onChangeText={(v) => { setNovo(v); setErro(''); }} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" returnKeyType="next" />
          <View style={{ height: 12 }} />
          <CampoFlutuante rotulo="Senha atual" icone="cadeado" value={senha} onChangeText={(v) => { setSenha(v); setErro(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false} returnKeyType={pede2f ? 'next' : 'done'} onSubmitEditing={pede2f ? undefined : pedir} />
          {pede2f ? (
            <>
              <View style={{ height: 12 }} />
              <CampoFlutuante rotulo="Código do aplicativo autenticador" icone="verificado" value={codigo2f} onChangeText={(v) => { setCodigo2f(v.slice(0, 12)); setErro(''); }} autoCapitalize="none" autoCorrect={false} keyboardType="number-pad" autoComplete="one-time-code" returnKeyType="done" onSubmitEditing={pedir} />
            </>
          ) : null}
        </>
      ) : (
        <>
          <T tam={13.5} style={{ lineHeight: 20, marginBottom: 14, opacity: 0.85 }}>
            Mandamos um código de 6 números para <T tam={13.5} peso="500">{novo.trim().toLowerCase()}</T>. Ele vale por 15 minutos. Se não
            chegar, confira a caixa de spam.
          </T>
          <CampoFlutuante rotulo="Código de 6 números" icone="verificado" value={codigo} onChangeText={(v) => { setCodigo(v.replace(/\D/g, '').slice(0, 6)); setErro(''); }} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} returnKeyType="done" onSubmitEditing={confirmar} />
          <Pressable accessibilityRole="button" onPress={() => { setEtapa('pedir'); setCodigo(''); setErro(''); }} style={{ alignSelf: 'flex-start', paddingVertical: 10 }}>
            <T tam={13} style={{ textDecorationLine: 'underline', opacity: 0.85 }}>Trocar o e-mail digitado ou pedir outro código</T>
          </Pressable>
        </>
      )}
      {erro ? (
        <View style={st.aviso}><Icone nome="alerta" tamanho={16} cor={cores.erro} /><T tam={13} cor={cores.erro} style={{ flex: 1, lineHeight: 18 }}>{erro}</T></View>
      ) : null}
      <Botao titulo={etapa === 'pedir' ? 'Mandar o código' : 'Confirmar o e-mail novo'} carregando={enviando} aoPressionar={etapa === 'pedir' ? pedir : confirmar} style={{ marginTop: 16 }} />
    </Folha>
  );
}

export function ContaSeguranca() {
  const { estado } = useLoja();
  const [trocandoEmail, setTrocandoEmail] = useState(false);
  const avisar = useAviso();
  const [trocando, setTrocando] = useState(false);
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [erros, setErros] = useState<{ atual?: string; nova?: string; repetida?: string; geral?: string }>({});
  const [enviando, setEnviando] = useState(false);

  const abrir = () => { setAtual(''); setNova(''); setRepetida(''); setErros({}); setTrocando(true); };

  const salvar = async () => {
    const e = validarNovaSenha(atual, nova, repetida);
    setErros(e);
    if (e.atual || e.nova || e.repetida) return;
    setEnviando(true);
    try {
      await alterarSenha(atual, nova);
      setTrocando(false);
      avisar('Senha alterada.');
    } catch (err) {
      setErros({ geral: err instanceof Error ? err.message : 'Não foi possível alterar a senha.' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={{ gap: 10, marginBottom: 20 }}>
      <Linha icone="email" titulo="E-mail da conta" sub={estado.usuario?.email ?? '—'} aoPressionar={() => setTrocandoEmail(true)} />
      <TrocarEmail aberta={trocandoEmail} aoFechar={() => setTrocandoEmail(false)} />
      <Linha icone="cadeado" titulo="Alterar senha" sub="Troque a senha da sua conta" aoPressionar={abrir} />
      <DoisFatores Linha={Linha} />

      <Folha aberta={trocando} aoFechar={() => setTrocando(false)} titulo="Alterar senha">
        <CampoFlutuante rotulo="Senha atual" icone="cadeado" value={atual} onChangeText={setAtual} secureTextEntry autoCapitalize="none" autoCorrect={false} erro={erros.atual} returnKeyType="next" />
        <View style={{ height: 12 }} />
        <CampoFlutuante rotulo="Nova senha" icone="cadeado" value={nova} onChangeText={setNova} secureTextEntry autoCapitalize="none" autoCorrect={false} erro={erros.nova} returnKeyType="next" />
        <View style={{ height: 10 }} />
        <ForcaSenha senha={nova} />
        <View style={{ height: 12 }} />
        <CampoFlutuante rotulo="Repita a nova senha" icone="cadeado" value={repetida} onChangeText={setRepetida} secureTextEntry autoCapitalize="none" autoCorrect={false} erro={erros.repetida} returnKeyType="done" onSubmitEditing={salvar} />
        {erros.geral ? (
          <View style={st.aviso}><Icone nome="alerta" tamanho={16} cor={cores.erro} /><T tam={13} cor={cores.erro} style={{ flex: 1, lineHeight: 18 }}>{erros.geral}</T></View>
        ) : null}
        <Botao titulo="Salvar nova senha" carregando={enviando} aoPressionar={salvar} style={{ marginTop: 16 }} />
      </Folha>
    </View>
  );
}

const st = estilos(() => StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: cores.linha2, backgroundColor: cores.cartao, minHeight: 64 },
  icone: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.destaqueForte },
  selo: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: cores.linha2 },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
}));
