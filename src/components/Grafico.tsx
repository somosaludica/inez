"use client";

import { useId, useState } from "react";

type Serie = { nome: string; cor: string; valores: number[]; formato?: "int" | "brl"; eixo?: "a" | "b" | "c" };

const fInt = new Intl.NumberFormat("pt-BR");
const fBrl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Linhas com dica ao passar o mouse (ou tocar): mostra o dia e os números de cada linha.
 * Contagens dividem a mesma escala (eixo "a"); reais usam a sua (eixo "b"), porque não cabem no mesmo eixo.
 */
export function Grafico({ rotulos, series, altura = 240 }: { rotulos: string[]; series: Serie[]; altura?: number }) {
  const [i, setI] = useState<number | null>(null);
  const id = useId();
  const W = 1000;
  const H = 300;
  const n = rotulos.length;
  const x = (k: number) => (n <= 1 ? W / 2 : (k / (n - 1)) * W);
  const maxEixo = (e: "a" | "b" | "c") => series.filter((x) => (x.eixo ?? "a") === e).flatMap((x) => x.valores).reduce((m, v) => (v > m ? v : m), 1);
  const caminhos = series.map((s) => {
    const max = maxEixo(s.eixo ?? "a");
    const y = (v: number) => H - 12 - (v / max) * (H - 36);
    return { ...s, d: s.valores.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" "), y };
  });
  const mover = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    const k = Math.round(((clientX - r.left) / r.width) * (n - 1));
    setI(Math.max(0, Math.min(n - 1, k)));
  };
  const fmt = (s: Serie, v: number) => (s.formato === "brl" ? fBrl.format(v) : fInt.format(v));
  const esquerda = i === null ? 0 : Math.min(88, Math.max(12, (x(i) / W) * 100));

  // Um dia só (período "hoje"): não há linha para traçar; os números do dia aparecem direto, sem precisar do mouse.
  if (n === 1) {
    return (
      <div>
        <p className="mudo" style={{ margin: "0 0 12px", fontSize: 12 }}>{rotulos[0]}</p>
        <ul className="grafico-dia">
          {series.map((s) => (
            <li key={s.nome}>
              <b>{fmt(s, s.valores[0])}</b>
              <span>
                <i style={{ background: s.cor }} />
                {s.nome}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <ul className="legenda">
        {series.map((s) => (
          <li key={s.nome}>
            <i style={{ background: s.cor }} />
            {s.nome}
          </li>
        ))}
      </ul>
      <div className="grafico" style={{ height: altura }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-labelledby={`${id}-t`}
          onMouseMove={(e) => mover(e.clientX, e.currentTarget)}
          onMouseLeave={() => setI(null)}
          onTouchStart={(e) => mover(e.touches[0].clientX, e.currentTarget)}
          onTouchMove={(e) => mover(e.touches[0].clientX, e.currentTarget)}
        >
          <title id={`${id}-t`}>{series.map((s) => `${s.nome}: ${fmt(s, s.valores.reduce((a, b) => a + b, 0))} no período`).join("; ")}</title>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} style={{ stroke: "var(--line)" }} strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          {caminhos.map((c) => (
            <path key={c.nome} d={c.d} fill="none" style={{ stroke: c.cor }} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
          {i !== null ? (
            <>
              <line x1={x(i)} x2={x(i)} y1="0" y2={H} style={{ stroke: "var(--mute)" }} strokeWidth="1" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
              {caminhos.map((c) => (
                <circle key={c.nome} cx={x(i)} cy={c.y(c.valores[i])} r="5" style={{ fill: c.cor, stroke: "var(--solid)" }} strokeWidth="2" vectorEffect="non-scaling-stroke" />
              ))}
            </>
          ) : null}
        </svg>
        {i !== null ? (
          <div className="grafico__dica" style={{ left: `${esquerda}%` }} role="status">
            <span className="mudo">{rotulos[i]}</span>
            {series.map((s) => (
              <b key={s.nome}>
                <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: s.cor, marginRight: 6 }} />
                {fmt(s, s.valores[i])} <span className="mudo" style={{ fontWeight: 400, fontSize: 12 }}>{s.nome}</span>
              </b>
            ))}
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12, color: "var(--mute)" }}>
        <span>{rotulos[0]}</span>
        <span>{rotulos[n - 1]}</span>
      </div>
    </div>
  );
}

/** Barras horizontais com número ao lado (lista ordenada). */
export function Barras({ itens, total }: { itens: { nome: string; n: number; extra?: string }[]; total?: number }) {
  const max = Math.max(1, ...itens.map((i) => i.n));
  const soma = total ?? itens.reduce((a, b) => a + b.n, 0);
  if (!itens.length) return <p className="vazio">sem dados no período.</p>;
  return (
    <ul className="barras">
      {itens.map((i) => (
        <li key={i.nome} title={`${i.nome}: ${fInt.format(i.n)}`}>
          <span>{i.nome}</span>
          <span className="mudo">
            {fInt.format(i.n)}
            {soma > 0 ? ` · ${Math.round((i.n / soma) * 100)}%` : ""}
            {i.extra ? ` · ${i.extra}` : ""}
          </span>
          <span className="barras__trilho" aria-hidden="true">
            <i style={{ width: `${(i.n / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
