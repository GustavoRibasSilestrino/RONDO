/* Salvar o perfil sem esperar (2026-12-25, pedido do dono: "a partir do momento que eu clique, a aba de edição já feche e já
   tenha a foto salvada", com a rodinha se demorar). Antes a janela ficava aberta, parada, até a foto subir, sem nada na tela.
   Agora, no toque em Salvar, a janela fecha e o app inteiro já mostra o que a pessoa escolheu (`enviando`), com a rodinha sobre a
   foto e no botão Editar perfil até o servidor confirmar. Sair do Perfil não interrompe o envio.
   Se não der certo (sem conexão, @ de outra pessoa), o perfil volta ao que era e a edição volta em `devolvida`, com tudo o que a
   pessoa escreveu e o motivo: a tela do Perfil reabre a janela com ela. */
import { ErroHttp } from '../api/cliente';
import { salvarPerfilNoServidor } from '../api/sincronia';
import { useAviso } from '../componentes/Estrutura';
import { comPrazo, enviarMidia, mostrarSemBaixar, removerMidia } from '../lib/midia';
import { criarSituacao } from '../lib/situacao';
import { useLoja } from './loja';

/* `foto`: o endereço no servidor, o id de uma foto escolhida agora (só neste aparelho) ou null, sem foto */
export type EdicaoPerfil = { nome: string; arroba: string; bio: string; foto: string | null };
export type ErrosPerfil = { nome?: string; arroba?: string; geral?: string };
type Situacao = { email: string; enviando: EdicaoPerfil | null; devolvida: { dados: EdicaoPerfil; erros: ErrosPerfil } | null };

const NADA: Situacao = { email: '', enviando: null, devolvida: null };
const situacao = criarSituacao<Situacao>(NADA);

export const ehLocal = (foto: string | null | undefined): foto is string => !!foto && !foto.startsWith('http');

/* só a da conta que está aberta: trocar de conta no meio do envio não mostra a edição da outra */
export function useEdicaoPerfil(): Situacao {
  const { estado } = useLoja();
  const s = situacao.usar();
  return s.email && s.email === estado.usuario?.email ? s : NADA;
}

export const esquecerDevolvida = (): void => situacao.publicar(NADA);

export function useSalvarPerfil(): (dados: EdicaoPerfil) => void {
  const { estado, commit } = useLoja();
  const avisar = useAviso();
  return (dados) => {
    const email = estado.usuario?.email ?? '';
    const antiga = estado.usuario?.foto;
    situacao.publicar({ email, enviando: dados, devolvida: null });
    void (async () => {
      /* uma foto nova (ou uma antiga que só existia neste aparelho) sobe para o Storage primeiro; no perfil fica o endereço dela */
      const local = ehLocal(dados.foto) ? dados.foto : null;
      let foto = dados.foto;
      try {
        if (local) {
          foto = (await enviarMidia({ id: local, tipo: 'imagem', largura: 0, altura: 0 })).url ?? local;
          if (foto === local) throw new Error('Não foi possível enviar a foto agora. Tente de novo.');
          await mostrarSemBaixar(foto, local);
        }
        await comPrazo(salvarPerfilNoServidor({ ...dados, foto }), 75_000, 'O servidor não respondeu. Tente de novo em alguns minutos.');
      } catch (e) {
        const motivo = e instanceof Error ? e.message : 'Não foi possível salvar o perfil agora.';
        const erros: ErrosPerfil = { geral: motivo };
        if (e instanceof ErroHttp && e.status === 409) { if (/nome/i.test(motivo) && !motivo.includes('@')) erros.nome = motivo; else erros.arroba = motivo; }
        /* a foto que já subiu não sobe de novo na próxima tentativa: a edição volta com o endereço dela */
        if (local && foto !== local) removerMidia([local]);
        situacao.publicar({ email, enviando: null, devolvida: { dados: { ...dados, foto }, erros } });
        avisar('O perfil não foi salvo.');
        return;
      }
      commit((e) => {
        if (!e.usuario || e.usuario.email !== email) return;
        e.perfilSocial.bio = dados.bio;
        e.usuario.nome = dados.nome; e.usuario.arroba = dados.arroba; e.usuario.foto = foto ?? undefined;
      });
      situacao.publicar(NADA);
      avisar('Perfil atualizado.');
      /* o que subiu não precisa mais do arquivo no aparelho; a foto antiga do servidor, o servidor apaga */
      const locais = [...new Set([local, ehLocal(antiga) ? antiga : null].filter((x): x is string => !!x))];
      if (locais.length) removerMidia(locais);
    })();
  };
}
