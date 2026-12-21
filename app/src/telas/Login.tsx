/* Entrar ou criar conta, antes de usar o app, é só pelo RONDIN (telas/Rondin.tsx). Não há formulário comum.
   No app do celular, a tela inicial (telas/Inicio.tsx) tem as duas opções e cada uma abre a conversa.
   No navegador não existe tela inicial: a pessoa já escolheu no site. O botão "Criar conta" ou "Entrar" traz `?conta=criar`
   ou `?conta=entrar` no endereço e a conversa abre direto nesse modo (sem o pedido, abre em "entrar"). A seta da primeira
   pergunta volta para o site.
   Ao tocar em "Criar conta" ou "Entrar" (no site ou na tela inicial do celular), o R do RONDO se forma antes da tela de
   entrar (componentes/FormacaoR.tsx, desde 2026-12-21, pedido do dono). No navegador, uma vez por visita, logo que a pessoa
   chega do site; no celular, a cada toque nos botões da tela inicial.
   Antes de tudo, o RONDIN se apresenta (telas/Apresentacao.tsx): no celular, logo depois da abertura; no navegador, logo
   que a pessoa chega do site. Uma vez por visita (quem sai da conta e volta não vê de novo). */
import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { Estado, Usuario } from '../tipos';
import type { ResultadoSocial } from '../api/loginSocial';
import { atrasoDaAbertura } from '../lib/abertura';
import { contaPedida, voltaPedida } from '../lib/entrada';
import { CadastroSocial } from './CadastroSocial';
import { Apresentacao } from './Apresentacao';
import { FormacaoR } from '../componentes/FormacaoR';
import { Inicio } from './Inicio';
import { Rondin } from './Rondin';
import { aquecerApi } from '../api/cliente';
import { EscuroContexto } from '../componentes/Ui';

export const SITE = 'https://www.userondo.com.br';   // o domínio próprio desde 2026-11-30 (antes userondo.vercel.app, que continua no ar)

type TelaLogin = 'inicio' | 'cadastro' | 'entrar';

const NA_WEB = Platform.OS === 'web';
/* onde esta tela começa. No celular, na tela inicial. No navegador, direto na conversa: no modo pedido pelo endereço (lido uma
   vez em lib/entrada.ts) na primeira vez, e em "entrar" depois (ex.: quem saiu da conta na mesma visita). */
let pedidoUsado = false;
let apresentou = false;   // a apresentação do RONDIN já apareceu nesta visita
let formou = false;       // o R já se formou nesta visita (navegador)
const telaDoEndereco = (): TelaLogin => (!NA_WEB ? 'inicio' : contaPedida === 'criar' && !pedidoUsado ? 'cadastro' : 'entrar');

/* entrar e criar conta são telas do RONDIN: escuras (o `T` sem cor usa o texto claro) */
export function Login(props: { aoEntrar: (usuario: Usuario, extra?: Partial<Estado>) => void }) {
  return <EscuroContexto.Provider value><LoginTelas {...props} /></EscuroContexto.Provider>;
}

function LoginTelas({ aoEntrar }: { aoEntrar: (usuario: Usuario, extra?: Partial<Estado>) => void }) {
  /* acorda o servidor já na apresentação: até a pessoa digitar e tocar em Entrar, ele tem tempo de ligar */
  useEffect(() => { aquecerApi(); }, []);
  const [tela, setTela] = useState<TelaLogin>(telaDoEndereco);
  const [apresentando, setApresentando] = useState(!apresentou);
  /* o R se formando: no navegador, logo ao chegar do site; no celular, depois do toque em "Criar conta" ou "Já tenho conta" */
  const [formando, setFormando] = useState<TelaLogin | null>(() => (NA_WEB && !formou ? telaDoEndereco() : null));
  const formar = (destino: TelaLogin) => setFormando(destino);
  /* entrou com Google ou Apple pela primeira vez: falta a data de nascimento e o aceite dos documentos */
  const [pendente, setPendente] = useState<Extract<ResultadoSocial, { precisaCadastro: true }> | null>(null);
  const aoSocial = (r: ResultadoSocial) => { if (r.precisaCadastro) setPendente(r); else aoEntrar(r.usuario); };

  /* o pedido do endereço vale uma vez: tira o `?conta=` para que recarregar a página volte à tela inicial */
  useEffect(() => {
    pedidoUsado = true;
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('conta') || url.searchParams.has('volta')) {
        url.searchParams.delete('conta');
        url.searchParams.delete('volta');   // lido uma vez em lib/entrada.ts e guardado para a visita
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch { /* sem history: segue com o endereço como está */ }
  }, []);

  if (formando) {
    return (
      <FormacaoR
        aoTerminar={() => { formou = true; if (!NA_WEB) setTela(formando); setFormando(null); }}
      />
    );
  }
  if (apresentando) {
    /* espera a abertura (a tela preta com o nome RONDO) sumir antes de a bolha nascer, no celular e no navegador */
    return <Apresentacao atraso={atrasoDaAbertura()} aoContinuar={() => { apresentou = true; setApresentando(false); }} />;
  }
  if (pendente) return <CadastroSocial tokenSocial={pendente.tokenSocial} nome={pendente.nome} email={pendente.email} aoVoltar={() => setPendente(null)} aoConcluir={aoEntrar} />;
  if (tela === 'inicio') return <Inicio aoCriar={() => formar('cadastro')} aoEntrar={() => formar('entrar')} aoSocial={aoSocial} />;
  /* a seta da primeira pergunta: no celular volta ao menu com as duas opções; no navegador, ao site */
  const aoVoltar = NA_WEB ? () => { window.location.assign(SITE + (voltaPedida ?? '')); } : () => setTela('inicio');
  return (
    <Rondin
      key={tela} modo={tela} aoEntrar={aoEntrar} aoVoltar={aoVoltar}
      aoSocial={NA_WEB ? aoSocial : undefined}   /* no navegador os botões do Google e da Apple ficam junto dos campos de entrada */
      aoTrocarModo={NA_WEB && tela === 'entrar' ? () => setTela('cadastro') : undefined}
    />
  );
}
