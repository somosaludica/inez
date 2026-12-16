"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { REMEMBER_COOKIE, REMEMBER_MAX_AGE } from "@/lib/supabase/cookies";

type Estado = { tipo: "form" } | { tipo: "link-enviado" } | { tipo: "erro"; msg: string };

function gravarLembrar(lembrar: boolean) {
  document.cookie = lembrar
    ? `${REMEMBER_COOKIE}=1; path=/; max-age=${REMEMBER_MAX_AGE}; samesite=lax; secure`
    : `${REMEMBER_COOKIE}=0; path=/; samesite=lax; secure`;
}

/** Entrada da INEZ. Só entra quem a Lúdica cadastrou (cadastro aberto fica desligado no Supabase). */
export default function Entrar() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [estado, setEstado] = useState<Estado>({ tipo: "form" });

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    gravarLembrar(lembrar);
    const { error } = await createClient().auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) {
      const msg =
        error.code === "invalid_credentials"
          ? "E-mail ou senha não conferem. Nunca criou senha? Peça um link de acesso abaixo."
          : /rate|limit/i.test(error.message)
            ? "Muitas tentativas. Espere um minuto e tente de novo."
            : `Não deu para entrar: ${error.message}`;
      setEstado({ tipo: "erro", msg });
      return;
    }
    location.replace("/bem-vindo");
  }

  async function receberLink() {
    if (!email) {
      setEstado({ tipo: "erro", msg: "Escreva seu e-mail para receber o link." });
      return;
    }
    setCarregando(true);
    gravarLembrar(lembrar);
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/confirmar` },
    });
    setCarregando(false);
    if (error) {
      const msg = /rate|limit|seconds/i.test(error.message)
        ? "O envio de e-mails está no limite agora. Espere alguns minutos."
        : /not found|signups not allowed|otp_disabled/i.test(`${error.code} ${error.message}`)
          ? "Esse e-mail ainda não tem acesso. Fale com a Lúdica."
          : `Não deu para mandar o link: ${error.message}`;
      setEstado({ tipo: "erro", msg });
      return;
    }
    setEstado({ tipo: "link-enviado" });
  }

  return (
    <main className="entrada">
      <div className="entrada__caixa vidro">
        <p className="marca" style={{ margin: 0 }}>
          <span className="marca__ponto" aria-hidden="true" />
          <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
        </p>
        <div>
          <h1>Entrar</h1>
          <p className="rotulo" style={{ marginTop: 6 }}>
            Artistas, managers e equipe da Lúdica entram pelo mesmo lugar.
          </p>
        </div>
        {estado.tipo === "link-enviado" ? (
          <p className="aviso aviso--ok" role="status">
            Link enviado. Abra o e-mail neste aparelho e toque no link para entrar.{" "}
            <button type="button" className="pilula" onClick={() => setEstado({ tipo: "form" })}>
              voltar
            </button>
          </p>
        ) : (
          <form onSubmit={entrar} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {estado.tipo === "erro" ? (
              <p className="aviso aviso--ruim" role="alert">
                {estado.msg}
              </p>
            ) : null}
            <label className="campo">
              <span>E-mail</span>
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="campo">
              <span>Senha</span>
              <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
            </label>
            <label className="troca">
              <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
              <span>Manter conectado neste aparelho</span>
            </label>
            <button className="pilula pilula--cheia" type="submit" disabled={carregando}>
              {carregando ? "entrando…" : "entrar"}
            </button>
            <button className="pilula" type="button" onClick={receberLink} disabled={carregando}>
              receber link de acesso por e-mail
            </button>
          </form>
        )}
        <p className="rotulo" style={{ fontSize: 12 }}>
          <a href="/privacidade">Política de privacidade</a> · INEZ powered by Lúdica
        </p>
      </div>
    </main>
  );
}
