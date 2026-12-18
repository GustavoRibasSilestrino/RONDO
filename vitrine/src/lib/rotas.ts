/* Criar conta e entrar acontecem só no app, na conversa com o RONDIN. O site apenas leva até lá: o `?conta=` diz em qual
   modo o app abre (o app lê isso em telas/Login.tsx e vai direto para o RONDIN, sem passar pela tela inicial). */
export const APP_CRIAR = "/app?conta=criar";
export const APP_ENTRAR = "/app?conta=entrar";
export const APP = "/app";
/* da loja: entra ou cria a conta na tela nova do RONDIN, no app, e volta para a loja (o app lê o `volta=loja` em
   app/src/lib/entrada.ts). Desde 2026-12-18 (pedido do dono) todo "Entrar" e "Criar conta" do site vai para essa tela; a
   tela antiga do próprio site (/entrar) saiu, e quem abrir /entrar é levado para o app (main.tsx). */
export const ENTRAR_LOJA = "/app?conta=entrar&volta=loja";
export const CRIAR_LOJA = "/app?conta=criar&volta=loja";
