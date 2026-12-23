/* Criar conta e entrar acontecem só no app, na conversa com o RONDIN. O site apenas leva até lá: o `?conta=` diz em qual
   modo o app abre (o app lê isso em telas/Login.tsx e vai direto para o RONDIN, sem passar pela tela inicial). */
export const APP_CRIAR = "/app?conta=criar";
export const APP_ENTRAR = "/app?conta=entrar";
export const APP = "/app";
/* o mascote em 3D: a mesma página que o app usa no provador (app/public/personagem.html), aberta num quadro na tela do mascote, já na
   pose do bíceps, a mesma da foto que aparece antes do 3D */
export const MASCOTE_3D = "/app/personagem.html?corpo=homem&pecas=shorts-verde,tenis-branco&pose=biceps&rolagem=livre";
/* Desde 2026-12-18 (pedido do dono) todo "Entrar" e "Criar conta" do site vai para a tela do RONDIN, no app; a tela antiga
   do próprio site (/entrar) saiu, e quem abrir /entrar é levado para o app (main.tsx). */
