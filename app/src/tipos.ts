/* Tipos do que o app guarda no aparelho. Datas são "AAAA-MM-DD"; momentos são milissegundos (Date.now()). */
import type { Rotina } from './dados';

export type Sexo = 'm' | 'f' | 'nd';   // 'nd' = prefiro não dizer: as contas de calorias usam a média das duas fórmulas

/* `arroba` é o nome de usuário (sem o @) e `foto` é o id da foto de perfil (guardada em lib/midia.ts); sem eles, vale o nome e a inicial. */
export type Usuario = { email: string; nome: string; arroba?: string; foto?: string; capa?: string; papel?: string; verificado?: boolean; pro?: boolean; marketing?: boolean; selo?: string | null };

export type Perfil = {
  sexo: Sexo;
  idade: number;
  peso: number;      // kg
  altura: number;    // cm
  atividade: number; // multiplicador: 1.2 sedentário, 1.375 leve, 1.55 moderado, 1.725 intenso
  objetivo: number;  // multiplicador da meta: 0.85 perder, 1 manter, 1.1 ganhar
  treinosOcultos?: string[];   // treinos (sugeridos ou fixos) que a pessoa jogou na lixeira da aba Treino; vale para toda conta
  foraDoRanking?: boolean;     // desligou "Aparecer no ranking" (Configurações, Privacidade)
};

/* O que o RONDIN pergunta no cadastro e o app guarda no perfil da conta (chave "perfilFit" no servidor).
   Os textos são ids estáveis (ver lib/rondinRoteiro.ts), não frases, para poder mudar o texto sem perder dados. */
export type PerfilFit = {
  sotaque: string;          // a voz (e a língua) que a pessoa escolheu para o RONDIN: 'br', 'gringo' ou 'espanhol'
  objetivo: string;
  sexo: 'm' | 'f' | 'nb' | 'nd';   // nb: não binário (desde 2026-12-18); nas contas, nb e nd usam a média
  altura: number;           // cm
  peso: number;             // kg
  experiencia: string;
  diasSemana: number;
  local: string;
  foco: string[];
  lesoes: string[];
  dia: string;              // movimento fora do treino
  corpo?: string;           // o tipo de corpo que a pessoa escolheu na foto: magro, medio, grande ou pesado (desde 2026-12-18)
  criadoEm: string;         // ISO
  treinosOcultos?: string[]; // treinos sugeridos que a pessoa jogou na lixeira (ids de lib/treinoSugerido.ts)
  /* o cadastro já teve estas perguntas (saíram em 2026-11-10, só ficaram as essenciais): contas antigas ainda as têm */
  pesoMeta?: number; duracao?: number; horario?: string; dieta?: string; sono?: string; agua?: string;
  trilha?: string; motivacao?: string; inimigo?: string; meta90?: string;
};

export type Serie = { kg: number; reps: number };
export type ExercicioFeito = { id: string; nome: string; series: Serie[] };

export type Treino = {
  data: string;
  rotina: string;
  nome: string;
  inicio: number;
  fim: number;
  exercicios: ExercicioFeito[];
};

export type SerieAtual = Serie & { ok: boolean };
export type TreinoAtual = {
  rotina: string;
  inicio: number;
  exercicios: { id: string; series: SerieAtual[] }[];
  descansoAte: number | null;
};

/* o id da refeição: as quatro de sempre ('cafe', 'almoco', 'lanche', 'jantar') ou uma criada pela pessoa (2026-11-18) */
export type TipoRefeicao = string;
export type Refeicao = {
  id: string;
  refeicao: TipoRefeicao;
  alimento: string;
  gramas: number;
  kcal: number;
  p: number;
  c: number;
  g: number;
};

/* Foto ou vídeo de uma publicação. O arquivo em si fica em lib/midia.ts; aqui só a referência e as medidas. */
export type Midia = { id: string; tipo: 'imagem' | 'video'; largura: number; altura: number; duracao?: number; url?: string };   // url: o arquivo no servidor, para os outros verem

export type CategoriaGrupo = 'treino' | 'corrida' | 'dieta' | 'constancia' | 'outro';

/* Publicações, curtidas, comentários, seguidores e clubes ficam no servidor, compartilhados entre as pessoas (api/social.ts).
   Aqui só o resumo da pessoa, guardado no aparelho para o nível e as missões funcionarem sem rede. Não sobe para o servidor. */
export type ResumoSocial = { id: number; posts: number; cheersDados: number; seguindo: number; seguidores: number; comentarios: number; clubesCriados: number; naoLidas: number };

export type Recado = {
  id: string;
  criado: number;
  entrega: string;   // data em que o recado pode ser ouvido
  pergunta: string;
  segundos: number;
  uri: string;
  onda?: number[];   // o volume da gravação resumido em barras (0 a 1), para desenhar a onda
  /* uma conversa com o RONDIN guarda uma resposta por vez: `grupo` é o id da conversa (as mesmas respostas do dia) e `turno`
     a ordem (1 = a pergunta do dia, 2 = a segunda pergunta). Recados antigos não têm nenhum dos dois. */
  grupo?: string;
  turno?: number;
};

/* O lado público do perfil: descrição, títulos exibidos (ids de lib/nivel.ts) e publicações em destaque (ids de Post). */
export type PerfilSocial = { bio: string; titulos: string[]; destaques: string[] };

/* Avisos locais do perfil (níveis novos e profissionais); os de curtidas, comentários e seguidores vêm do servidor. 'medalha', 'brownie',
   'troca' e 'troca_ok' são de coleções que saíram do app: só existem em avisos antigos (lib/notificacoes.ts, avisoAntigo). */
export type Notificacao = { id: string; tipo: 'cheers' | 'comentario' | 'seguidor' | 'treino' | 'nivel' | 'medalha' | 'brownie' | 'profissional' | 'troca' | 'troca_ok'; texto: string; quando: number; lida: boolean; ref?: string };


/* O personagem 3D da pessoa (desde 2026-12-22): o nome que ela deu, o corpo e os looks. Cada look tem um nome e as peças vestidas
   (ids de lib/roupas.ts); `look` é o que está em uso. */
export type Look = { id: string; nome: string; pecas: string[] };
export type Personagem = { nome: string; corpo: 'homem' | 'mulher'; looks: Look[]; look: string; criadoEm: string; viuProvador?: boolean };

export type Estado = {
  v: 1;
  usuario: Usuario | null;
  perfil: Perfil;
  perfilFit: PerfilFit | null;                 // as respostas do RONDIN no cadastro (objetivo, rotina, sotaque...); null em contas antigas
  treinos: Treino[];
  treinoAtual: TreinoAtual | null;
  rotinasProprias: Rotina[];                   // treinos que a pessoa criou ou enviou; somam-se aos fixos de dados.ts
  refeicoes: Record<string, Refeicao[]>;
  refeicoesConfig: { id: string; nome: string }[] | null;   // as refeições da pessoa, na ordem; null = as quatro de sempre
  /* a foto de cada refeição, por dia (o id da mídia guardada no aparelho; lib/midia.ts) e quando foi tirada: a mais recente vira o
     ícone do dia no calendário da Dieta. Fica só no aparelho, como as outras fotos. */
  alimentosProprios: { id: string; nome: string; kcal: number; p: number; c: number; g: number }[];   // alimentos que a pessoa criou (valores por 100 g)
  /* a foto do prato de cada refeição: `id` é a foto tirada (arquivo do aparelho) ou, quando veio da busca de imagens (desde
     2026-12-21), o endereço da foto na Pexels, com o fotógrafo e o link para o crédito */
  fotosRefeicao: Record<string, Partial<Record<TipoRefeicao, FotoRefeicao>>>;
  agua: Record<string, number>;
  checkins: Record<string, boolean>;
  pesos: { data: string; kg: number }[];
  social: ResumoSocial;                        // o que o servidor diz sobre a atividade social da pessoa
  perfilSocial: PerfilSocial;
  semeadoSocial: boolean;
  recados: Recado[];
  notificacoes: Notificacao[];
  ultimoEmail: string;                         // o e-mail da última conta que entrou neste aparelho: outra conta começa com os dados limpos
  xpExtra: number;                             // XP somado ao da atividade; só o dono da conta usa (vem da API)
  pro: boolean;                                // plano PRO ativo, vindo da API
  nivelAvisado: number | null;                 // o último nível que a pessoa já viu comemorado; null até a primeira leitura
  profissionais: Record<string, boolean>;      // profissionais para quem a pessoa enviou um pedido de contato, por id
  /* das contas de antes de 2026-12-22: as missões ("missao:t10") e os níveis que já tinham dado prêmio. Só serve para uma missão
     cumprida continuar cumprida; o que é cumprido agora vai para `missoesFeitas` */
  missoesFeitas: string[] | null;              // as missões já cumpridas ("missao:t10"), para o prêmio em roupas ser entregue depois
  personagem: Personagem | null;               // o personagem 3D da pessoa; null até ela criar o dela

  semeado: boolean;
};

export type FotoRefeicao = { id: string; quando: number; autor?: string; link?: string };
