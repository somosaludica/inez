"use client";

import { useState } from "react";
import { brl, divisao, n } from "@/lib/formato";
import { ESTADO_ANUNCIO, Miniatura } from "./Galerias";
import { nomeEvento } from "@/lib/eventos";

/** "resultado" e "evento" vêm no próprio anúncio quando a tabela tem período próprio; senão valem os de "extras" (período da página). */
type Anuncio = { id: string; nome: string; campanha: string; gasto: number; impressoes: number; cliques: number; conversoes: number; resultado?: number; evento?: string };
export type ExtraAnuncio = { evento: string; resultado: number | null; campanhaId: string; estado?: string; miniatura?: string | null; link?: string };
type Coluna = "nome" | "gasto" | "impressoes" | "cliques" | "resultado" | "custo";

const ESTADOS: Record<string, string> = { ACTIVE: "ativa", PAUSED: "pausada", CAMPAIGN_PAUSED: "pausada", ADSET_PAUSED: "pausada", ARCHIVED: "arquivada", DELETED: "apagada", IN_PROCESS: "em análise", WITH_ISSUES: "com problema", PENDING_REVIEW: "em análise", DISAPPROVED: "reprovada" };

/**
 * Anúncios agrupados por campanha. A linha da campanha traz o total, o estado (ativa ou não) e abre os anúncios.
 * Clicar no título de uma coluna ordena por ela; clicar de novo inverte. O rodapé soma tudo.
 * "Resultado" é a coluna Resultados do Gerenciador: o evento ou a meta de cada campanha (conversão, alcance, cliques...).
 */
export function TabelaAnuncios({ anuncios, extras, campanhas }: { anuncios: Anuncio[]; extras: Record<string, ExtraAnuncio>; campanhas: Record<string, { estado: string }> }) {
  const [ordem, setOrdem] = useState<{ col: Coluna; desc: boolean }>({ col: "gasto", desc: true });
  const [abertas, setAbertas] = useState<Set<string>>(new Set());

  const res = (a: Anuncio) => (a.conversoes > 0 ? a.conversoes : (a.resultado ?? extras[a.id]?.resultado ?? 0));
  const ev = (a: Anuncio) => nomeEvento(a.evento ?? extras[a.id]?.evento);
  const valor = (x: { nome: string; gasto: number; impressoes: number; cliques: number; resultado: number }, col: Coluna): number | string =>
    col === "nome" ? x.nome.toLowerCase() : col === "custo" ? (x.resultado ? x.gasto / x.resultado : Number.POSITIVE_INFINITY) : x[col];
  const comparar = <T extends { nome: string; gasto: number; impressoes: number; cliques: number; resultado: number }>(a: T, b: T) => {
    const va = valor(a, ordem.col);
    const vb = valor(b, ordem.col);
    const c = typeof va === "string" || typeof vb === "string" ? String(va).localeCompare(String(vb), "pt-BR") : va - vb;
    return ordem.desc ? -c : c;
  };

  const grupos = new Map<string, Anuncio[]>();
  for (const a of anuncios) {
    const k = a.campanha || "sem campanha";
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }
  const lista = [...grupos.entries()]
    .map(([campanha, itens]) => {
      const eventos = [...new Set(itens.map(ev).filter(Boolean))];
      const estado = campanhas[itens.map((a) => extras[a.id]?.campanhaId).find(Boolean) ?? ""]?.estado ?? "";
      return {
        nome: campanha,
        itens: itens.map((a) => ({ ...a, resultado: res(a) })).sort(comparar),
        gasto: itens.reduce((t, a) => t + a.gasto, 0),
        impressoes: itens.reduce((t, a) => t + a.impressoes, 0),
        cliques: itens.reduce((t, a) => t + a.cliques, 0),
        conversoes: itens.reduce((t, a) => t + a.conversoes, 0),
        // Campanha de conversão: soma as conversões, mesmo com eventos diferentes (Ouvir, Hypeddit...).
        // Campanha de alcance, cliques etc.: soma o resultado só se todos os anúncios contam a mesma coisa.
        resultado: itens.some((a) => a.conversoes > 0) ? itens.reduce((t, a) => t + a.conversoes, 0) : eventos.length <= 1 ? itens.reduce((t, a) => t + res(a), 0) : 0,
        misto: eventos.length > 1 && !itens.some((a) => a.conversoes > 0),
        eventos,
        estado,
      };
    })
    .sort(comparar);

  const total = lista.reduce((t, g) => ({ gasto: t.gasto + g.gasto, impressoes: t.impressoes + g.impressoes, cliques: t.cliques + g.cliques, conversoes: t.conversoes + g.conversoes }), { gasto: 0, impressoes: 0, cliques: 0, conversoes: 0 });
  // Alcance e impressões custam frações de centavo por unidade: o custo é mostrado por mil, como no Gerenciador.
  const porMil = (evento?: string) => evento === "alcance" || evento === "impressões";
  const custo = (g: number, c: number, evento?: string) => {
    if (!(c > 0) || !Number.isFinite(divisao(g, c))) return "—";
    return porMil(evento) ? `${brl((g / c) * 1000)} por mil` : brl(divisao(g, c));
  };
  const alternar = (c: string) =>
    setAbertas((antes) => {
      const d = new Set(antes);
      if (d.has(c)) d.delete(c);
      else d.add(c);
      return d;
    });
  const Cab = ({ col, children, num = true }: { col: Coluna; children: React.ReactNode; num?: boolean }) => (
    <th className={num ? "num" : undefined} aria-sort={ordem.col === col ? (ordem.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => setOrdem((o) => ({ col, desc: o.col === col ? !o.desc : col !== "nome" }))} title="Ordenar por esta coluna">
        {children}
        <span aria-hidden="true" style={{ opacity: ordem.col === col ? 1 : 0.35 }}>{ordem.col === col ? (ordem.desc ? "↓" : "↑") : "↕"}</span>
      </button>
    </th>
  );

  return (
    <div className="tabela-rola">
      <table className="tabela">
        <thead>
          <tr>
            <Cab col="nome" num={false}>Campanha e anúncio</Cab>
            <Cab col="gasto">Gasto</Cab>
            <Cab col="impressoes">Impressões</Cab>
            <Cab col="cliques">Cliques</Cab>
            <Cab col="resultado">Resultado</Cab>
            <Cab col="custo">Custo por resultado</Cab>
          </tr>
        </thead>
        {lista.map((g) => {
          const aberta = abertas.has(g.nome);
          return (
            <tbody key={g.nome}>
              <tr className="tabela__grupo">
                <td>
                  <button type="button" className="tabela__abrir" aria-expanded={aberta} onClick={() => alternar(g.nome)}>
                    <span aria-hidden="true" className="tabela__seta">{aberta ? "−" : "+"}</span>
                    <span>
                      {g.nome}
                      {g.estado ? (
                        <span className="estado-campanha" data-ativa={g.estado === "ACTIVE" ? "" : undefined}>
                          {ESTADOS[g.estado] ?? g.estado.toLowerCase()}
                        </span>
                      ) : null}
                      <span className="mudo" style={{ display: "block", fontSize: 12, fontWeight: 400 }}>
                        {g.itens.length} {g.itens.length === 1 ? "anúncio" : "anúncios"}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="num">{brl(g.gasto)}</td>
                <td className="num">{n(g.impressoes)}</td>
                <td className="num">{n(g.cliques)}</td>
                <td className="num">
                  {g.misto ? "vários" : n(g.resultado)}
                  <span className="mudo" style={{ display: "block", fontSize: 12, fontWeight: 400 }}>{g.eventos.length ? g.eventos.join(", ") : "conversões"}</span>
                </td>
                <td className="num">{g.misto ? "—" : custo(g.gasto, g.resultado, g.eventos[0])}</td>
              </tr>
              {aberta
                ? g.itens.map((a) => (
                    <tr key={a.id}>
                      <td style={{ paddingLeft: 36 }}>
                        <span className="anuncio-linha">
                          <Miniatura src={extras[a.id]?.miniatura} className="anuncio-mini" />
                          <span style={{ minWidth: 0, overflowWrap: "break-word" }}>
                            {a.nome || a.id}
                            {extras[a.id]?.estado ? (
                              <span className="estado-campanha" data-ativa={extras[a.id]?.estado === "ACTIVE" ? "" : undefined}>
                                {ESTADO_ANUNCIO[extras[a.id]!.estado!] ?? extras[a.id]!.estado!.toLowerCase()}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className="num">{brl(a.gasto)}</td>
                      <td className="num">{n(a.impressoes)}</td>
                      <td className="num">{n(a.cliques)}</td>
                      <td className="num">
                        {n(a.resultado)}
                        {ev(a) ? <span className="mudo" style={{ display: "block", fontSize: 12 }}>{ev(a)}</span> : null}
                      </td>
                      <td className="num">{custo(a.gasto, a.resultado, ev(a))}</td>
                    </tr>
                  ))
                : null}
            </tbody>
          );
        })}
        <tfoot>
          <tr>
            <td>
              Total de {lista.length} {lista.length === 1 ? "campanha" : "campanhas"}
            </td>
            <td className="num">{brl(total.gasto)}</td>
            <td className="num">{n(total.impressoes)}</td>
            <td className="num">{n(total.cliques)}</td>
            <td className="num">
              {n(total.conversoes)}
              <span className="mudo" style={{ display: "block", fontSize: 12, fontWeight: 400 }}>conversões</span>
            </td>
            <td className="num">
              {custo(total.gasto, total.conversoes)}
              <span className="mudo" style={{ display: "block", fontSize: 12, fontWeight: 400 }}>por conversão</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
