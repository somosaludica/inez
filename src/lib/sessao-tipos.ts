export type Papel = "dono" | "gestor" | "artista";

/** O que pode fazer cada papel (decisão de 15/12; a regra de verdade está no banco, isto só desenha a tela). */
export const PODE = {
  operar: (p: Papel) => p === "dono" || p === "gestor", // filtro, anúncios, conexão do Meta, links
  verFas: (p: Papel) => p === "dono" || p === "artista",
  exportarFas: (p: Papel) => p === "dono" || p === "artista",
  apagarFa: (p: Papel) => p === "dono",
  equipe: (p: Papel) => p === "dono", // convidar pessoas, criar artistas
  conectarRedes: (_p: Papel) => true, // artista conecta as próprias redes
};

