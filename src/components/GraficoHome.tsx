"use client";

import { useState } from "react";
import { Grafico } from "./Grafico";

type Dia = { d: string; visitas: number; cliques: number; gasto: number; conversoes: number };
export type SerieLink = { id: string; titulo: string; serie: { d: string; visitas: number; cliques: number }[] };
export type SerieEventos = { eventos: string[]; dias: { d: string; por: Record<string, number> }[] };

const CORES = ["#f3901f", "#5fb3a1", "#f7f1e6", "#8fa7ff", "#e6c35c", "#d98ad6", "#9aa4ad", "#c2353b"];

/** "offsite_conversion.fb_pixel_custom.Ouvir" → "Ouvir". */
function nomeEvento(e: string): string {
  if (/^offsite_conversion\.custom\.\d+$/.test(e)) return "conversão personalizada";
  return (e.replace(/ \(total de eventos personalizados\)$/, "").split(".").pop() ?? e).replace(/^fb_pixel_/, "").replace(/_/g, " ");
}

/** Períodos longos viram semanas (soma da semana), para a linha continuar legível. */
function agrupar(dias: string[], series: number[][]): { rotulos: string[]; series: number[][] } {
  const longo = dias.length > 120;
  const anos = new Set(dias.map((d) => d.slice(0, 4))).size > 1;
  const fmt = (d: string) =>
    new Date(d + "T12:00:00-03:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", ...(anos ? { year: "2-digit" } : {}), timeZone: "America/Sao_Paulo" }).replace(/\./g, "");
  if (!longo) return { rotulos: dias.map(fmt), series };
  const rotulos: string[] = [];
  const out = series.map(() => [] as number[]);
  for (let i = 0; i < dias.length; i += 7) {
    rotulos.push(`semana de ${fmt(dias[i])}`);
    series.forEach((s, k) => out[k].push(s.slice(i, i + 7).reduce((a, b) => a + b, 0)));
  }
  return { rotulos, series: out };
}

/** Gráfico do nível Manager: geral, conversões por evento contra o investimento, ou comparação entre músicas. */
export function GraficoHome({ dias, serie, links, eventos }: { rotulos: string[]; dias: string[]; serie: Dia[]; links: SerieLink[]; eventos: SerieEventos | null }) {
  const [modo, setModo] = useState<"geral" | "eventos" | "musicas">("geral");
  const [medida, setMedida] = useState<"cliques" | "visitas">("cliques");
  const temEventos = Boolean(eventos?.eventos.length);

  let conteudo: React.ReactNode;
  if (modo === "geral") {
    const base = [serie.map((d) => d.visitas), serie.map((d) => d.cliques), serie.map((d) => Number(d.conversoes)), serie.map((d) => Number(d.gasto))];
    const g = agrupar(dias, base);
    conteudo = (
      <Grafico
        rotulos={g.rotulos}
        series={[
          { nome: "visitas nos links", cor: "var(--text)", valores: g.series[0] },
          { nome: "plays nos links", cor: "#f3901f", valores: g.series[1] },
          { nome: "conversões nos anúncios (Meta)", cor: "#5fb3a1", valores: g.series[2], eixo: "c" },
          { nome: "investido", cor: "#c2353b", valores: g.series[3], formato: "brl", eixo: "b" },
        ]}
      />
    );
  } else if (modo === "eventos") {
    const porDia = new Map((eventos?.dias ?? []).map((x) => [x.d, x.por]));
    const lista = eventos?.eventos ?? [];
    const base = [...lista.map((e) => dias.map((d) => Number(porDia.get(d)?.[e] ?? 0))), serie.map((d) => Number(d.gasto))];
    const g = agrupar(dias, base);
    conteudo = temEventos ? (
      <Grafico
        rotulos={g.rotulos}
        series={[
          ...lista.map((e, i) => ({ nome: nomeEvento(e), cor: CORES[i % CORES.length], valores: g.series[i] })),
          { nome: "investido", cor: "#c2353b", valores: g.series[lista.length], formato: "brl" as const, eixo: "b" as const },
        ]}
      />
    ) : (
      <p className="vazio">Sem conversões de anúncios neste período. Se o período é antigo, o histórico pode ainda estar sendo carregado (Contas › ler agora).</p>
    );
  } else {
    const g = agrupar(
      dias,
      links.map((l) => l.serie.map((d) => d[medida])),
    );
    conteudo = links.length ? (
      <Grafico rotulos={g.rotulos} series={links.map((l, i) => ({ nome: l.titulo, cor: CORES[i % CORES.length], valores: g.series[i] }))} />
    ) : (
      <p className="vazio">Ainda não há músicas com link para comparar.</p>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        <div className="periodo" role="group" aria-label="O que o gráfico mostra">
          <button type="button" aria-pressed={modo === "geral"} onClick={() => setModo("geral")}>
            geral
          </button>
          <button type="button" aria-pressed={modo === "eventos"} onClick={() => setModo("eventos")}>
            conversões por evento x investido
          </button>
          <button type="button" aria-pressed={modo === "musicas"} onClick={() => setModo("musicas")}>
            comparar músicas
          </button>
        </div>
        {modo === "musicas" ? (
          <div className="periodo" role="group" aria-label="Medida">
            <button type="button" aria-pressed={medida === "cliques"} onClick={() => setMedida("cliques")}>
              plays
            </button>
            <button type="button" aria-pressed={medida === "visitas"} onClick={() => setMedida("visitas")}>
              visitas
            </button>
          </div>
        ) : null}
      </div>
      {conteudo}
    </div>
  );
}
