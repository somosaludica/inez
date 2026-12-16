"use client";

import { useState } from "react";

type Secao = { id: string; nome: string; slides: number };
const ATALHOS: Record<string, string[]> = { "Para marca ou gravadora": ["musicas", "redes", "conteudo", "publico"], "Para o tráfego": ["campanhas", "trafego", "saude"] };

export function EscolherRelatorio({ secoes, links }: { secoes: Secao[]; links: { id: string; titulo: string }[] }) {
  const [per, setPer] = useState("28");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [link, setLink] = useState("");
  const [tipo, setTipo] = useState<"completo" | "personalizado">("completo");
  const [marcadas, setMarcadas] = useState<string[]>(secoes.map((s) => s.id));
  const [anexo, setAnexo] = useState(true);
  const usadas = tipo === "completo" ? secoes.map((s) => s.id) : marcadas;
  const slides = 2 + secoes.filter((s) => usadas.includes(s.id)).reduce((a, s) => a + s.slides, 0) + (anexo ? 1 : 0);
  const q = new URLSearchParams({ p: per, s: usadas.join(","), anexo: anexo ? "1" : "0" });
  if (per === "personalizado") {
    q.set("de", de);
    q.set("ate", ate);
  }
  if (link) q.set("link", link);
  const valido = per !== "personalizado" || (de && ate && de <= ate);

  return (
    <div className="linha">
      <section className="cartao vidro" style={{ flex: "2 1 460px", display: "flex", flexDirection: "column", gap: 24 }}>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 16, fontWeight: 500, marginBottom: 12 }}>1. Período</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {[
              ["7", "7 dias"],
              ["28", "28 dias"],
              ["90", "90 dias"],
              ["mes-passado", "mês passado"],
              ["personalizado", "escolher datas"],
            ].map(([v, r]) => (
              <button key={v} type="button" className={`pilula ${per === v ? "pilula--cheia" : ""}`} aria-pressed={per === v} onClick={() => setPer(v)}>
                {r}
              </button>
            ))}
          </div>
          {per === "personalizado" ? (
            <div className="grade" style={{ marginTop: 12 }}>
              <label className="campo">
                <span>De</span>
                <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
              </label>
              <label className="campo">
                <span>Até</span>
                <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
              </label>
            </div>
          ) : null}
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 16, fontWeight: 500, marginBottom: 12 }}>2. Recorte</legend>
          <label className="campo">
            <span>Músicas</span>
            <select value={link} onChange={(e) => setLink(e.target.value)}>
              <option value="">todas as músicas</option>
              {links.map((l) => (
                <option key={l.id} value={l.id}>
                  só {l.titulo}
                </option>
              ))}
            </select>
            <small>O recorte por música vale para a seção de músicas; anúncios e redes são do artista.</small>
          </label>
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 16, fontWeight: 500, marginBottom: 12 }}>3. O que entra</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className={`pilula ${tipo === "completo" ? "pilula--cheia" : ""}`} aria-pressed={tipo === "completo"} onClick={() => setTipo("completo")}>
              Completo
            </button>
            <button type="button" className={`pilula ${tipo === "personalizado" ? "pilula--cheia" : ""}`} aria-pressed={tipo === "personalizado"} onClick={() => setTipo("personalizado")}>
              Personalizado
            </button>
          </div>
          {tipo === "personalizado" ? (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                {Object.entries(ATALHOS).map(([nome, ids]) => (
                  <button key={nome} type="button" className="pilula" onClick={() => setMarcadas(ids)}>
                    {nome}
                  </button>
                ))}
                <button type="button" className="pilula" onClick={() => setMarcadas(secoes.map((s) => s.id))}>
                  marcar tudo
                </button>
              </div>
              <p className="rotulo">Capa e resumo da Inez sempre entram.</p>
              {secoes.map((s) => (
                <label key={s.id} className="troca" style={{ justifyContent: "space-between" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <input type="checkbox" checked={marcadas.includes(s.id)} onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, s.id] : m.filter((x) => x !== s.id)))} />
                    {s.nome}
                  </span>
                  <span className="mudo" style={{ fontSize: 13 }}>
                    {s.slides} slide{s.slides > 1 ? "s" : ""}
                  </span>
                </label>
              ))}
            </div>
          ) : null}
          <label className="troca" style={{ marginTop: 8 }}>
            <input type="checkbox" checked={anexo} onChange={(e) => setAnexo(e.target.checked)} />
            <span>Incluir o detalhe de backoffice (tabelas completas, como anexo)</span>
          </label>
        </fieldset>
      </section>
      <section className="cartao vidro" style={{ flex: "1 1 260px", alignSelf: "flex-start", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>Seu relatório</h2>
        <p className="rotulo">
          {tipo === "completo" ? "Completo" : "Personalizado"} · {usadas.length} seç{usadas.length === 1 ? "ão" : "ões"} · cerca de {slides} slides
        </p>
        <p className="rotulo">Onde faltar dado no período, o slide mostra &quot;sem dado&quot;, nunca zero. Lista de fãs e IPs não entram, só números.</p>
        <a className="pilula pilula--cheia" aria-disabled={!valido} href={valido ? `/relatorio?${q}` : undefined} target="_blank" rel="noopener" style={valido ? undefined : { opacity: 0.5, pointerEvents: "none" }}>
          gerar PDF
        </a>
      </section>
    </div>
  );
}
