"use client";

import { useState } from "react";

const httpsOk = (v: string) => /^https:\/\/\S+$/.test(v.trim());

/** Endereço de uma plataforma com botão para abrir e conferir (usa o que está escrito agora no campo). */
export function CampoPlataforma({ chave, nome, valor, auto }: { chave: string; nome: string; valor: string; auto: boolean }) {
  const [url, setUrl] = useState(valor);
  const pode = httpsOk(url);
  return (
    <>
      <span style={{ fontSize: 14 }}>
        {nome}
        {auto && url === valor && url ? <span className="chip" style={{ marginLeft: 6, fontSize: 11 }}>auto</span> : null}
      </span>
      <label className="campo">
        <span className="esconder">Link no {nome}</span>
        <input name={`url_${chave}`} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://…" />
      </label>
      {pode ? (
        <a className="pilula" href={url.trim()} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o link do ${nome} numa aba nova`}>
          abrir
        </a>
      ) : (
        <span className="pilula" aria-hidden="true" style={{ opacity: 0.35, cursor: "default" }}>
          abrir
        </span>
      )}
    </>
  );
}

/** Capa com prévia: mostra a imagem do endereço digitado e avisa se não carregar. */
export function CampoCapa({ valor, titulo }: { valor: string; titulo: string }) {
  const [url, setUrl] = useState(valor);
  const [falhou, setFalhou] = useState(false);
  const pode = httpsOk(url);
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "flex-start", minWidth: 0 }}>
      <div
        style={{ flex: "0 0 112px", width: 112, height: 112, borderRadius: 16, overflow: "hidden", background: "var(--soft)", display: "grid", placeItems: "center", textAlign: "center", fontSize: 11, color: "var(--mute)", padding: pode && !falhou ? 0 : 8 }}
      >
        {pode && !falhou ? (
          <img key={url} src={url.trim()} alt={`Prévia da capa de ${titulo}`} width={112} height={112} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={() => setFalhou(true)}
            ref={(el) => {
              // A imagem pode falhar antes de a página ganhar vida (onError perdido): confere ao montar.
              if (el && el.complete && el.naturalWidth === 0) setFalhou(true);
            }}
          />
        ) : falhou ? (
          "a imagem não carregou"
        ) : (
          "sem capa"
        )}
      </div>
      <label className="campo" style={{ flex: "1 1 auto" }}>
        <span>Capa (endereço https)</span>
        <input
          name="capa_url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setFalhou(false);
          }}
          inputMode="url"
        />
        {pode ? (
          <small>
            <a href={url.trim()} target="_blank" rel="noopener noreferrer">
              abrir a imagem em tamanho real
            </a>
          </small>
        ) : null}
      </label>
    </div>
  );
}
