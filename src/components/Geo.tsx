"use client";

import { useRef, useState } from "react";
import BR from "@/lib/mapa-br.json";

type Item = { nome: string; n: number; sub?: string };
const MAPA = BR as Record<string, { name: string; d: string }>;
const fInt = new Intl.NumberFormat("pt-BR");

function cor(p: number) {
  const a = p >= 0.2 ? 1 : p >= 0.08 ? 0.74 : p >= 0.04 ? 0.5 : p > 0 ? 0.3 : 0;
  return a ? `rgba(243, 144, 31, ${a})` : "var(--bar)";
}

/**
 * Onde está o público, em três painéis que deslizam (Brasil, Mundo, Cidades).
 * Mapa: contornos dos estados de @svg-maps/brazil (Victor Cazanave, CC BY 4.0), simplificados.
 */
export function Geo({ estados, mundo, cidades }: { estados: Record<string, number>; mundo: Item[]; cidades: Item[] }) {
  const [aba, setAba] = useState(0);
  const [uf, setUf] = useState<string | null>(null);
  const toque = useRef<[number, number] | null>(null);
  const totalBr = Object.values(estados).reduce((a, b) => a + b, 0);
  const ranking = Object.entries(estados).sort((a, b) => b[1] - a[1]);
  const foco = uf ?? ranking[0]?.[0] ?? null;
  const abas = ["Brasil", "Mundo", "Cidades"];

  return (
    <div
      onTouchStart={(e) => (toque.current = [e.touches[0].clientX, e.touches[0].clientY])}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0];
        if (!toque.current) return;
        const dx = t.clientX - toque.current[0];
        const dy = t.clientY - toque.current[1];
        toque.current = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) setAba((a) => Math.max(0, Math.min(2, a + (dx < 0 ? 1 : -1))));
      }}
    >
      <div role="tablist" aria-label="Onde está o público" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {abas.map((nome, k) => (
          <button key={nome} role="tab" aria-selected={aba === k} className={`pilula ${aba === k ? "pilula--cheia" : ""}`} onClick={() => setAba(k)}>
            {nome}
          </button>
        ))}
      </div>

      {aba === 0 ? (
        totalBr ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
            <svg viewBox="0 0 613 639" role="img" aria-label={`Mapa do Brasil: ${ranking.slice(0, 4).map(([c, v]) => `${MAPA[c]?.name ?? c} ${Math.round((v / totalBr) * 100)}%`).join(", ")}`} style={{ flex: "1 1 260px", maxWidth: 420, display: "block", overflow: "visible" }}>
              {Object.entries(MAPA).map(([c, e]) => (
                <path
                  key={c}
                  d={e.d}
                  onMouseEnter={() => setUf(c)}
                  onClick={() => setUf(c)}
                  style={{ fill: cor((estados[c] ?? 0) / totalBr), stroke: "var(--solid)", strokeWidth: 1.4, strokeLinejoin: "round", cursor: "pointer" }}
                >
                  <title>{`${e.name}: ${fInt.format(estados[c] ?? 0)} visitas`}</title>
                </path>
              ))}
              {foco && MAPA[foco] ? <path d={MAPA[foco].d} style={{ fill: "none", stroke: "var(--text)", strokeWidth: 4, strokeLinejoin: "round", pointerEvents: "none" }} /> : null}
            </svg>
            <div style={{ flex: "1 1 220px", minWidth: 0 }}>
              {foco ? (
                <p style={{ margin: "0 0 14px" }} role="status">
                  <span className="rotulo">{MAPA[foco]?.name ?? foco}</span>
                  <span className="numero" style={{ display: "block" }}>
                    {Math.round(((estados[foco] ?? 0) / totalBr) * 100)}% <small>das visitas do Brasil</small>
                  </span>
                </p>
              ) : null}
              <ul className="barras">
                {ranking.slice(0, 6).map(([c, v]) => (
                  <li key={c} onMouseEnter={() => setUf(c)}>
                    <span>{MAPA[c]?.name ?? c}</span>
                    <span className="mudo">{fInt.format(v)}</span>
                    <span className="barras__trilho" aria-hidden="true">
                      <i style={{ width: `${(v / ranking[0][1]) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="vazio">Sem visitas do Brasil no período.</p>
        )
      ) : (
        <Lista itens={aba === 1 ? mundo : cidades} />
      )}
    </div>
  );
}

function Lista({ itens }: { itens: Item[] }) {
  if (!itens.length) return <p className="vazio">sem dados no período.</p>;
  const total = itens.reduce((a, b) => a + b.n, 0);
  return (
    <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}>
      {itens.map((i, k) => (
        <li key={i.nome + k} style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr) auto", gap: 12, alignItems: "center", minHeight: 44, borderBottom: "1px solid var(--line)" }}>
          <span className="mudo">{k + 1}</span>
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {i.nome}
            {i.sub ? <span className="mudo" style={{ fontSize: 12 }}> · {i.sub}</span> : null}
          </span>
          <span>
            {fInt.format(i.n)} <span className="mudo">· {Math.round((i.n / total) * 100)}%</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
