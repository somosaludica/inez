"use client";

import { useEffect, useState } from "react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import "../../painel.css";

/**
 * Chegada de qualquer link de acesso (convite, link mágico, recuperar senha): grava a sessão e abre o painel.
 * Convite e recuperação levam para definir a senha.
 */
export default function Confirmar() {
  const [erro, setErro] = useState("");
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const q = new URLSearchParams(location.search);
      const h = new URLSearchParams(location.hash.slice(1));
      const tipo = (q.get("type") ?? h.get("type") ?? "magiclink") as EmailOtpType;
      let falha: string | null = null;
      if (q.get("token_hash")) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: q.get("token_hash")!, type: tipo });
        falha = error?.message ?? null;
      } else if (q.get("code")) {
        const { error } = await supabase.auth.exchangeCodeForSession(q.get("code")!);
        falha = error?.message ?? null;
      } else if (h.get("access_token") && h.get("refresh_token")) {
        const { error } = await supabase.auth.setSession({ access_token: h.get("access_token")!, refresh_token: h.get("refresh_token")! });
        falha = error?.message ?? null;
      } else {
        falha = h.get("error_description") ?? q.get("error_description") ?? "Link incompleto.";
      }
      if (falha) {
        setErro(falha);
        return;
      }
      location.replace(tipo === "invite" || tipo === "recovery" ? "/painel/conta?senha=1" : "/bem-vindo");
    })();
  }, []);
  return (
    <div className="inez">
      <main className="entrada">
        <div className="entrada__caixa vidro" role="status">
          {erro ? (
            <>
              <h1>Esse link não funcionou.</h1>
              <p className="rotulo">Ele pode ter expirado ou já ter sido usado. Peça um novo à Lúdica ou entre com e-mail e senha.</p>
              <p className="rotulo" style={{ fontSize: 12 }}>{erro}</p>
              <a href="/entrar" className="pilula pilula--cheia">
                ir para a entrada
              </a>
            </>
          ) : (
            <p className="rotulo">Entrando…</p>
          )}
        </div>
      </main>
    </div>
  );
}
