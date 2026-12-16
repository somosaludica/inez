"use client";

import { useState } from "react";
import { Grafico } from "./Grafico";

type Dia = { d: string; visitas: number; cliques: number; gasto: number; conversoes: number };
export type SerieLink = { id: string; titulo: string; serie: { d: string; visitas: number; cliques: number }[] };

const CORES = ["#f3901f", "#f7f1e6", "#c2353b", "#5fb3a1", "#8fa7ff", "#e6c35c", "#d98ad6", "#9aa4ad"];

/** Gráfico do nível Manager com duas leituras: o geral (links + Meta) e a comparação entre músicas. */
export function GraficoHome({ rotulos, serie, links }: { rotulos: string[]; serie: Dia[]; links: SerieLink[] }) {
  const [modo, setModo] = useState<"geral" | "musicas">("geral");
  const [medida, setMedida] = useState<"cliques" | "visitas">("cliques");
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        <div className="periodo" role="group" aria-label="O que o gráfico mostra">
          <button type="button" aria-pressed={modo === "geral"} onClick={() => setModo("geral")}>
            geral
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
      {modo === "geral" ? (
        <Grafico
          rotulos={rotulos}
          series={[
            { nome: "visitas nos links", cor: "var(--text)", valores: serie.map((d) => d.visitas) },
            { nome: "plays nos links", cor: "#f3901f", valores: serie.map((d) => d.cliques) },
            { nome: "conversões nos anúncios (Meta)", cor: "#5fb3a1", valores: serie.map((d) => Number(d.conversoes)), eixo: "c" },
            { nome: "investido", cor: "#c2353b", valores: serie.map((d) => Number(d.gasto)), formato: "brl", eixo: "b" },
          ]}
        />
      ) : links.length ? (
        <Grafico rotulos={rotulos} series={links.map((l, i) => ({ nome: l.titulo, cor: CORES[i % CORES.length], valores: l.serie.map((d) => d[medida]) }))} />
      ) : (
        <p className="vazio">Ainda não há músicas com link para comparar.</p>
      )}
    </div>
  );
}
