/* A tela de carregamento do navegador (public/index.html, gerada por scripts/gerar-carregando.mjs): só o preto,
   antes de o app carregar (desde 2026-12-21 sem o RONDIN nem animação). Quando o app está pronto, ela sai na hora. */
import { Platform } from 'react-native';

let tirada = false;
export function tirarCarregando(): void {
  if (tirada || Platform.OS !== 'web' || typeof document === 'undefined') return;
  tirada = true;
  const el = document.getElementById('carregando');
  if (!el) return;
  el.remove();
}
