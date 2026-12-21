/* Gera public/index.html: a página que o navegador mostra ANTES de o app carregar. Ela já nasce preta (sem a tela branca)
   e parada: desde 2026-12-21 (pedido do dono) não há RONDIN nem animação de entrada, só o preto até o app aparecer.
   Quando o app termina de carregar, ele tira essa tela (src/lib/carregando.ts).

   Uso (dentro da pasta app): node scripts/gerar-carregando.mjs */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

const html = `<!doctype html>
<html lang="pt-BR" style="background:#000">
  <head>
    <meta charset="utf-8" />
    <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, shrink-to-fit=no" />
    <meta name="theme-color" content="#000000" />
    <meta name="color-scheme" content="dark" />
    <title>%WEB_TITLE%</title>
    <!-- gerado por scripts/gerar-carregando.mjs: não edite à mão -->
    <style id="expo-reset">
      html, body { height: 100%; background: #000; color-scheme: dark; }
      body { overflow: hidden; margin: 0; }
      #root { display: flex; height: 100%; flex: 1; }
      /* a tela de carregamento: só o preto, por cima de tudo, até o app tirar */
      #carregando { position: fixed; inset: 0; z-index: 2147483000; background: #000; }
    </style>
  </head>

  <body style="background:#000">
    <noscript> Para usar o RONDO, ative o JavaScript. </noscript>
    <div id="carregando" aria-hidden="true"></div>
    <div id="root"></div>
  </body>
</html>
`;
mkdirSync(join(raiz, 'public'), { recursive: true });
writeFileSync(join(raiz, 'public', 'index.html'), html);
console.log(`public/index.html gerado (${(html.length / 1024).toFixed(1)} KB).`);
