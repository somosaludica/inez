/** Formato do que painel_resumo (migração 0002) devolve. */
export type Resumo = {
  dias: number;
  de: string;
  ate: string;
  visitas: number;
  cliques: number;
  cliques_pagos: number;
  contatos: number;
  playlist: number;
  visitantes: number;
  barrados: number;
  motivos: Record<string, number>;
  serie: { d: string; visitas: number; cliques: number; gasto: number; conversoes: number }[];
  origens: { origem: string; visitas: number; cliques: number; pago: boolean }[];
  plataformas: { plataforma: string; n: number }[];
  paises: { pais: string; n: number }[];
  estados: { estado: string; n: number }[];
  cidades: { cidade: string; pais: string; n: number }[];
  aparelhos: Record<string, number>;
  apps: Record<string, number>;
  links: { id: string; titulo: string; slug: string; no_ar: boolean; visitas: number; cliques: number }[];
  meta: {
    gasto_mes: number;
    gasto: number;
    conversoes: number;
    impressoes: number;
    cliques: number;
    lido_em: string | null;
    anuncios: { id: string; nome: string; campanha: string; gasto: number; impressoes: number; cliques: number; conversoes: number; dias: number }[];
  };
  ig: {
    seguidores: number | null;
    seguidores_antes: number | null;
    alcance: number;
    top: {
      id: string;
      formato: string;
      legenda: string;
      link: string;
      miniatura: string | null;
      alcance: number | null;
      curtidas: number | null;
      comentarios: number | null;
      salvos: number | null;
      compartilhamentos: number | null;
      publicado_em: string;
    } | null;
  };
  fas: number;
  fas_periodo: number;
  filtro: { ligado: boolean; desde: string | null };
};
