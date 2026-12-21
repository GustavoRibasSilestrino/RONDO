/* Os mascotinhos de treino (os browniezinhos). São 57 (12 comuns, 13 incomuns, 13 raros, 11 épicos e 8 lendários: a folha
   de arte do dono tinha 69; o Browdiabinho, o Browinferno e o Browdemônio saíram a pedido dele, e em 2026-11-25, quando os
   mascotes viraram 3D, saíram os nove que ficaram sem 3D).
   Desde 2026-12-21 (pedido do dono) não existe mais loja: os mascotes só se ganham nas missões do app. O site só os mostra
   (components/Recompensas.tsx). O servidor tem a mesma contagem (backend/app/servicos/loja.py, RARIDADES); um teste de lá
   confere que os números batem. */
export type Raridade = "comum" | "incomum" | "rara" | "epica" | "lendaria";

/* a ordem é a das linhas da folha de mascotes (assets/mascotes/mascotes.webp): comum em cima, lendária embaixo.
   Cada raridade fica numa linha só (o teste do servidor lê assim). */
export const RARIDADES: { id: Raridade; nome: string; estrelas: number; quantos: number }[] = [
  { id: "comum", nome: "Comum", estrelas: 1, quantos: 12 },   // 13 casas, uma vazia (o Browpolicial saiu)
  { id: "incomum", nome: "Incomum", estrelas: 2, quantos: 13 },   // 14 casas, uma vazia (o Browdiabinho saiu)
  { id: "rara", nome: "Rara", estrelas: 3, quantos: 13 },   // 14 casas, uma vazia (o Browgelo saiu)
  { id: "epica", nome: "Épica", estrelas: 4, quantos: 11 },   // 14 casas, três vazias (o Browinferno, o Browcosmonauta e o Browmagma saíram)
  { id: "lendaria", nome: "Lendária", estrelas: 5, quantos: 8 },   // 14 casas, seis vazias (o Browdemônio, o Browglacial, o Browdiamante, o Browciber, o Browglitch e o Browsombra saíram)
];
/* a folha tem 14 colunas por 5 linhas de células iguais (proporção 160 x 176); a linha dos comuns tem 13. Desde 2026-11-25
   cada mascote é o retrato do modelo 3D (brand/mascotes-voxel/exportar_todos.py), e a folha é montada por
   brand/mascotes-voxel/montar_folha.py, que lê os NOMES daqui. */
export const FOLHA = { colunas: 14, linhas: 5, celula: [160, 176] as const };
export const TOTAL_MASCOTES = RARIDADES.reduce((a, r) => a + r.quantos, 0);   // 57

/* O nome de cada brownie: "Brow" mais o que ele é (pedido do dono: "se for chef, Browchef"). Uma lista por raridade, na
   ordem das colunas da folha de mascotes. Os nomes foram dados olhando a arte, um por um. null é um mascote tirado a pedido
   do dono (a casa fica vazia e as chaves dos outros não mudam). O servidor tira o mesmo (backend/app/servicos/loja.py, TIRADOS). */
export const NOMES: (string | null)[][] = [
  ["Browraiz", null, "Browchef", "Browmaneiro", "Browpiloto", "BrowDJ", "Browanjo", "Brownoel", "Browcaubói", "Browmago", "Browpolar", "Browsapo", "Browgamer"],
  ["Browpedreiro", "Browdelegado", "Browenfermeiro", "Browabóbora", "Browfantasma", "Browalien", null, "Browgato", "Browpirata", "Browcavaleiro", "Browcoelho", "Browurso", "Browsafira", "Browdino"],
  ["Browrei", "Browquerubim", "Browastronauta", null, "Browfogo", "Browcoringa", "Browcristal", "Browfeiticeiro", "Browfaraó", "Browvampiro", "Browfera", "Browcoral", "Browrena", "Browpanda"],
  ["Browfênix", "Browhacker", null, "Browvalquíria", "Browcupido", null, "Browgeada", "Browarquimago", "Browametista", "Browsamurai", "Browunicórnio", "Browninja", null, "Browrubi"],
  ["Browimperador", "Browramsés", "Browsolar", "Browdivino", "Browdragão", "Browceleste", "Browneon", "Browtrevas", null, null, null, null, null, null],
];
export const nomeDe = (linha: number, coluna: number) => NOMES[linha]?.[coluna] ?? "Mascotinho";
