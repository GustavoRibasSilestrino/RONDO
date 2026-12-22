# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Pessoas no Brasil que treinam (academia, casa, rua) e querem constância: acompanhar treino, dieta, água e evolução, e se comparar com a própria versão de ontem. Falam português (o RONDIN também fala inglês e espanhol). Entram pelo celular, em sessões curtas. Há menores de idade entre os usuários, com autorização de responsável (LGPD, art. 14). Existe ainda um público profissional (nutricionistas e personal trainers verificados por CRN/CREF).

## Product Purpose
O RONDO é um app de treino, dieta, constância e comunidade, com recados de voz para o "eu do futuro" e profissionais verificados. O site (esta pasta, `vitrine/`) divulga o app, leva à criação de conta e hospeda as páginas legais. Sucesso do site: a pessoa entende a proposta em segundos e cria a conta ou abre o app.

## Positioning
"Compita com quem você foi ontem": o rival é a própria versão anterior, não outras pessoas. O RONDIN, agente conversacional com voz, é quem entra, cadastra e acompanha a pessoa. Nenhum app de treino vizinho tem o recado de voz para o eu do futuro nem o RONDIN como porta de entrada.

## Operating Context
Site estático em Vite + React 19 + TypeScript, publicado na Vercel (`https://userondo.vercel.app`); o app fica em `/app`; a API (FastAPI) fica no Render. Push na `main` publica tudo. Os cabeçalhos de segurança do site fixam `font-src 'self'` e `img-src 'self' data: blob:`: fontes e imagens precisam ser servidas pelo próprio site, nunca por CDN.

## Capabilities and Constraints
- Planos hoje no site: Grátis, PRO e Profissional. Preços vivem em `vitrine/src/data/`.
- **Sem loja e sem mascotinhos (2026-12-22, pedido do dono):** os browniezinhos saíram do site e do app. O mascote do RONDO agora é um personagem 3D humano, montado com os modelos do dono: cada pessoa cria o seu no app, dá um nome e troca as roupas no provador do perfil.

## Brand Commitments
Nome RONDO; símbolo em `public/assets/logo/`; o RONDIN (esfera de pontos, em vídeo 3D e canvas). Fotos de paisagem em pixel art do dono (`src/assets/cenas/`). Tudo em português do Brasil, sem emoji como ícone.

## Evidence on Hand
O personagem 3D do dono (`RONDO 3D/`, fora do git; a cópia leve fica em `app/public/modelos/personagem/`). Não há depoimentos, clientes nem números de venda: nada disso pode ser inventado.

## Product Principles
1. Compita com ontem: tudo reforça a constância, não a comparação com os outros.
2. Transparência: nada de promessa que o produto não cumpre.
3. O RONDIN é a porta de entrada: caminhos de entrar e criar conta passam por ele.
4. Segurança e privacidade de menores primeiro (LGPD, ECA Digital).

## Accessibility & Inclusion
Respeitar `prefers-reduced-motion`; alvos de toque de 44 px; contraste mínimo AA; navegação por teclado completa; nenhuma informação só por cor (raridade tem nome e estrelas).
