/* O convite de um clube, compartilhado pelo celular (WhatsApp, mensagem...). O privado leva o código, quando a pessoa pode vê-lo. */
import { Share } from 'react-native';
import type { Clube } from '../../api/social';
import { SITE } from '../Login';

export async function convidarParaClube(g: Clube, avisar: (m: string) => void): Promise<void> {
  const mensagem = g.privado && g.codigo
    ? `Entre no meu clube "${g.nome}" no RONDO. Código de convite: ${g.codigo}`
    : `Venha para o clube "${g.nome}" no RONDO: ${SITE}`;
  try {
    await Share.share({ message: mensagem });
  } catch {
    avisar('Compartilhar não está disponível neste aparelho.');
  }
}
