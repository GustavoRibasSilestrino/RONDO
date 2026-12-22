import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/* Publicado, /app é o app (vercel.json). No computador, os arquivos soltos do app (app/public: a página do mascote em 3D) saem
   daqui, para a tela do mascote funcionar sem subir o app. Não entra no pacote do site. */
const PUBLICO_DO_APP = fileURLToPath(new URL("../app/public", import.meta.url));
const TIPOS: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".ttf": "font/ttf" };
function arquivosDoApp(): Plugin {
  const servir = (req: IncomingMessage, res: ServerResponse, seguir: () => void) => {
    const caminho = decodeURIComponent((req.url ?? "").split("?")[0]);
    const arquivo = normalize(join(PUBLICO_DO_APP, caminho.slice("/app".length)));
    if (!caminho.startsWith("/app/") || !arquivo.startsWith(PUBLICO_DO_APP) || !existsSync(arquivo) || !statSync(arquivo).isFile()) return seguir();
    res.setHeader("Content-Type", TIPOS[extname(arquivo)] ?? "application/octet-stream");
    createReadStream(arquivo).pipe(res);
  };
  return {
    name: "arquivos-do-app",
    configureServer: (servidor) => { servidor.middlewares.use(servir); },
    configurePreviewServer: (servidor) => { servidor.middlewares.use(servir); },
  };
}

export default defineConfig({
  plugins: [react(), arquivosDoApp()],
  server: { port: 5175, host: true },
});
