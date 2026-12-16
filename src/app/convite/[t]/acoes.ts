"use server";

import { adminClient } from "@/lib/supabase/admin";
import { conferirConvite } from "@/lib/convite";

type Retorno = { ok: boolean; msg: string; email?: string };

/** Cria a senha a partir do convite. Depois disso, o convite (e os emitidos antes) não vale mais. */
export async function criarSenhaPeloConvite(_: Retorno | null, form: FormData): Promise<Retorno> {
  const c = conferirConvite(String(form.get("t") ?? ""));
  if (!c) return { ok: false, msg: "Este convite expirou ou não é válido. Peça um novo à Lúdica." };
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 10) return { ok: false, msg: "Use pelo menos 10 caracteres." };
  if (senha !== String(form.get("senha2") ?? "")) return { ok: false, msg: "As duas senhas não são iguais." };
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.getUserById(c.uid);
  if (error || !data.user?.email) return { ok: false, msg: "Não achei este acesso. Peça um novo convite à Lúdica." };
  const usado = Number(data.user.app_metadata?.convite_usado_em ?? 0);
  if (usado >= c.emitido) return { ok: false, msg: "Este convite já foi usado. Entre com seu e-mail e a senha que você criou." };
  const r = await admin.auth.admin.updateUserById(c.uid, {
    password: senha,
    email_confirm: true,
    app_metadata: { ...(data.user.app_metadata ?? {}), convite_usado_em: Date.now() },
  });
  if (r.error) return { ok: false, msg: /weak|pwned|password/i.test(r.error.message) ? "Essa senha é fácil demais de adivinhar. Escolha outra." : `Não deu para criar a senha: ${r.error.message}` };
  return { ok: true, msg: "Senha criada.", email: data.user.email };
}
