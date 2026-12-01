/* A loja de mascotinhos fica no site (www.userondo.com.br/loja), paga pela Stripe. O app no navegador leva até ela (desde
   2026-12-01, pedido do dono: mais gente vendo a loja); o app instalado do iPhone e do Android não, porque a Apple e o Google
   não deixam vender itens digitais do app por fora das lojas deles (nem mandar a pessoa comprar fora).
   No navegador, o app e o site ficam no mesmo endereço e dividem a conta: a pessoa chega na loja já entrada. */
import { Linking, Platform } from 'react-native';
import { SITE } from '../telas/Login';

export const podeAbrirLoja = Platform.OS === 'web';

export function abrirLoja(): void {
  if (!podeAbrirLoja) return;
  if (typeof window !== 'undefined' && window.location.origin === new URL(SITE).origin) {
    window.location.assign('/loja');   // mesma aba: a conta já está entrada no site
    return;
  }
  void Linking.openURL(`${SITE}/loja`);
}
