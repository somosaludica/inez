"use client";

import { useActionState, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { REMEMBER_COOKIE, REMEMBER_MAX_AGE } from "@/lib/supabase/cookies";
import { criarSenhaPeloConvite } from "./acoes";

/** Cria a senha e já entra: quem recebeu o convite não precisa digitar nada além da senha nova. */
export function FormularioConvite({ token, email }: { token: string; email: string }) {
  const [estado, enviar, pendente] = useActionState(criarSenhaPeloConvite, null);
  const [entrando, setEntrando] = useState(false);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!estado?.ok || !estado.email) return;
    setEntrando(true);
    document.cookie = `${REMEMBER_COOKIE}=1; path=/; max-age=${REMEMBER_MAX_AGE}; samesite=lax; secure`;
    createClient()
      .auth.signInWithPassword({ email: estado.email, password: senha })
      .then(({ error }) => {
        if (error) {
          setEntrando(false);
          setErro("Senha criada, mas não consegui entrar sozinho. Entre com seu e-mail e a senha nova.");
          return;
        }
        location.replace("/bem-vindo");
      });
  }, [estado, senha]);

  if (erro) {
    return (
      <>
        <p className="aviso aviso--ruim" role="alert">
          {erro}
        </p>
        <a href="/entrar" className="pilula pilula--cheia">
          ir para a entrada
        </a>
      </>
    );
  }

  return (
    <form action={enviar} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <input type="hidden" name="t" value={token} />
      {/* E-mail visível ajuda o gerenciador de senhas do celular a guardar o par certo. */}
      <label className="campo">
        <span>Seu e-mail</span>
        <input type="email" value={email} readOnly autoComplete="username" />
      </label>
      <label className="campo">
        <span>Crie uma senha</span>
        <input type="password" name="senha" autoComplete="new-password" minLength={10} required value={senha} onChange={(e) => setSenha(e.target.value)} />
        <small>Pelo menos 10 caracteres.</small>
      </label>
      <label className="campo">
        <span>Repita a senha</span>
        <input type="password" name="senha2" autoComplete="new-password" minLength={10} required />
      </label>
      {estado && !estado.ok ? (
        <p className="aviso aviso--ruim" role="alert">
          {estado.msg}
        </p>
      ) : null}
      <button className="pilula pilula--cheia" type="submit" disabled={pendente || entrando} aria-busy={pendente || entrando || undefined}>
        {entrando ? "entrando…" : pendente ? "um instante…" : "criar senha e entrar"}
      </button>
    </form>
  );
}
