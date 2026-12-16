/** Seções do relatório (decisão de 15/12: Completo ou Personalizado por checklist). Capa e resumo sempre entram. */
export const SECOES = [
  { id: "musicas", nome: "Performance das músicas", slides: 2 },
  { id: "campanhas", nome: "Campanhas e anúncios", slides: 2 },
  { id: "redes", nome: "Redes sociais", slides: 1 },
  { id: "conteudo", nome: "Conteúdo", slides: 1 },
  { id: "publico", nome: "Público", slides: 1 },
  { id: "trafego", nome: "Tráfego", slides: 1 },
  { id: "fas", nome: "Fãs", slides: 1 },
  { id: "saude", nome: "Saúde dos links", slides: 1 },
] as const;
export type SecaoId = (typeof SECOES)[number]["id"];

export const ATALHOS: Record<string, SecaoId[]> = {
  "Para marca ou gravadora": ["musicas", "redes", "conteudo", "publico"],
  "Para o tráfego": ["campanhas", "trafego", "saude"],
};

/** Período do relatório: dias + data final (o banco calcula de ate-dias+1 até ate). */
export function periodo(tipo: string, de?: string, ate?: string, hoje = new Date()): { dias: number; ate: string; rotulo: string } {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const sp = new Date(hoje.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const hj = iso(new Date(Date.UTC(sp.getFullYear(), sp.getMonth(), sp.getDate())));
  if (tipo === "mes-passado") {
    const fim = new Date(Date.UTC(sp.getFullYear(), sp.getMonth(), 0));
    return { dias: fim.getUTCDate(), ate: iso(fim), rotulo: fim.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }) };
  }
  if (tipo === "personalizado" && de && ate && /^\d{4}-\d{2}-\d{2}$/.test(de) && /^\d{4}-\d{2}-\d{2}$/.test(ate)) {
    const a = new Date(de + "T00:00:00Z");
    const b = new Date((ate > hj ? hj : ate) + "T00:00:00Z");
    const dias = Math.max(1, Math.min(400, Math.round((b.getTime() - a.getTime()) / 86400_000) + 1));
    return { dias, ate: iso(b), rotulo: `${a.toLocaleDateString("pt-BR", { timeZone: "UTC" })} a ${b.toLocaleDateString("pt-BR", { timeZone: "UTC" })}` };
  }
  const dias = tipo === "7" ? 7 : tipo === "90" ? 90 : 28;
  return { dias, ate: hj, rotulo: `últimos ${dias} dias` };
}
