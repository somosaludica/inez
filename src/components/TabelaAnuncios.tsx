"use client";

import { useState } from "react";
import { brl, divisao, n } from "@/lib/formato";

type Anuncio = { id: string; nome: string; campanha: string; gasto: number; impressoes: number; cliques: number; conversoes: number };

/** Nome curto do evento contado como conversão (ex.: "offsite_conversion.fb_pixel_custom.Ouvir" → "Ouvir"). */
function nomeEvento(e: string | undefined): string {
  if (!e) return "";
  if (/^offsite_conversion\.custom\.\d+$/.test(e)) return "conversão personalizada";
  const fim = e.split(".").pop() ?? e;
  return fim.replace(/^fb_pixel_/, "").replace(/_/g, " ");
}

/** Anúncios agrupados por campanha: a linha da campanha traz o total e abre as linhas dos anúncios. */
export function TabelaAnuncios({ anuncios, eventos }: { anuncios: Anuncio[]; eventos: Record<string, string> }) {
  const grupos = new Map<string, Anuncio[]>();
  for (const a of anuncios) {
    const k = a.campanha || "sem campanha";
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }
  const lista = [...grupos.entries()]
    .map(([campanha, itens]) => ({
      campanha,
      itens,
      gasto: itens.reduce((t, a) => t + a.gasto, 0),
      impressoes: itens.reduce((t, a) => t + a.impressoes, 0),
      cliques: itens.reduce((t, a) => t + a.cliques, 0),
      conversoes: itens.reduce((t, a) => t + a.conversoes, 0),
      eventos: [...new Set(itens.map((a) => nomeEvento(eventos[a.id])).filter(Boolean))],
    }))
    .sort((a, b) => b.gasto - a.gasto);
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set(lista.length === 1 ? [lista[0].campanha] : []));
  const alternar = (c: string) =>
    setAbertas((antes) => {
      const d = new Set(antes);
      if (d.has(c)) d.delete(c);
      else d.add(c);
      return d;
    });
  const custo = (g: number, c: number) => (Number.isFinite(divisao(g, c)) ? brl(divisao(g, c)) : "—");

  return (
    <div className="tabela-rola">
      <table className="tabela">
        <thead>
          <tr>
            <th>Campanha e anúncio</th>
            <th className="num">Gasto</th>
            <th className="num">Impressões</th>
            <th className="num">Cliques</th>
            <th className="num">Conversões</th>
            <th className="num">Custo por conversão</th>
          </tr>
        </thead>
        {lista.map((g) => {
          const aberta = abertas.has(g.campanha);
          return (
            <tbody key={g.campanha}>
              <tr className="tabela__grupo">
                <td>
                  <button type="button" className="tabela__abrir" aria-expanded={aberta} onClick={() => alternar(g.campanha)}>
                    <span aria-hidden="true" className="tabela__seta">{aberta ? "−" : "+"}</span>
                    <span>
                      {g.campanha}
                      <span className="mudo" style={{ display: "block", fontSize: 12, fontWeight: 400 }}>
                        {g.itens.length} {g.itens.length === 1 ? "anúncio" : "anúncios"}
                        {g.eventos.length ? ` · conta: ${g.eventos.join(", ")}` : ""}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="num">{brl(g.gasto)}</td>
                <td className="num">{n(g.impressoes)}</td>
                <td className="num">{n(g.cliques)}</td>
                <td className="num">{n(g.conversoes)}</td>
                <td className="num">{custo(g.gasto, g.conversoes)}</td>
              </tr>
              {aberta
                ? g.itens.map((a) => (
                    <tr key={a.id}>
                      <td style={{ paddingLeft: 48 }}>{a.nome || a.id}</td>
                      <td className="num">{brl(a.gasto)}</td>
                      <td className="num">{n(a.impressoes)}</td>
                      <td className="num">{n(a.cliques)}</td>
                      <td className="num">
                        {n(a.conversoes)}
                        {nomeEvento(eventos[a.id]) ? <span className="mudo" style={{ display: "block", fontSize: 12 }}>{nomeEvento(eventos[a.id])}</span> : null}
                      </td>
                      <td className="num">{custo(a.gasto, a.conversoes)}</td>
                    </tr>
                  ))
                : null}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
