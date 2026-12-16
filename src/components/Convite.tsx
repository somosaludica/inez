"use client";

import { useActionState } from "react";
import { Copiar } from "./Formulario";

type Retorno = { ok: boolean; msg: string; link?: string } | null;

export function Convite({ acao, artistas }: { acao: (a: Retorno, f: FormData) => Promise<Retorno>; artistas: { id: string; nome: string }[] }) {
  const [estado, enviar, pendente] = useActionState(acao, null);
  return (
    <form action={enviar} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="grade">
        <label className="campo">
          <span>E-mail</span>
          <input type="email" name="email" required autoComplete="off" />
        </label>
        <label className="campo">
          <span>Papel</span>
          <select name="papel" defaultValue="artista">
            <option value="artista">Artista (vê só o próprio painel)</option>
            <option value="gestor">Gestor (todos os artistas; não exporta nem apaga fãs)</option>
            <option value="dono">Dono (tudo)</option>
          </select>
        </label>
        <label className="campo">
          <span>Artista (para o papel Artista)</span>
          <select name="artista" defaultValue="">
            <option value="">—</option>
            {artistas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      {estado ? (
        <div className={`aviso ${estado.ok ? "aviso--ok" : "aviso--ruim"}`} role={estado.ok ? "status" : "alert"}>
          <p style={{ margin: 0 }}>{estado.msg}</p>
          {estado.link ? (
            <p style={{ margin: "10px 0 0", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <code style={{ wordBreak: "break-all", fontSize: 12 }}>{estado.link}</code>
              <Copiar texto={estado.link} />
            </p>
          ) : null}
        </div>
      ) : null}
      <div>
        <button className="pilula pilula--cheia" type="submit" disabled={pendente}>
          {pendente ? "um instante…" : "gerar acesso"}
        </button>
      </div>
    </form>
  );
}
