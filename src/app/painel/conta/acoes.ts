"use server";

import { revalidatePath } from "next/cache";
import { sessao } from "@/lib/sessao";

type Retorno = { ok: boolean; msg: string };

export async function definirSenha(_: Retorno | null, form: FormData): Promise<Retorno> {
  const s = await sessao();
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 10) return { ok: false, msg: "Use pelo menos 10 caracteres." };
  if (senha !== String(form.get("senha2") ?? "")) return { ok: false, msg: "As duas senhas não são iguais." };
  const { error } = await s.supabase.auth.updateUser({ password: senha });
  if (error) return { ok: false, msg: /reauth|recent/i.test(error.message) ? "Por segurança, entre de novo com um link de acesso e troque a senha logo em seguida." : error.message };
  return { ok: true, msg: "Senha definida." };
}

export async function salvarNome(_: Retorno | null, form: FormData): Promise<Retorno> {
  const s = await sessao();
  const nome = String(form.get("nome") ?? "").trim().slice(0, 80);
  const { error } = await s.supabase.from("perfis").update({ nome }).eq("id", s.uid);
  if (error) return { ok: false, msg: error.message };
  revalidatePath("/painel/conta");
  return { ok: true, msg: "Salvo." };
}

/** Equipe: por 2 horas, os acessos deste login contam como de fã (para testar eventos no Meta). */
export async function testarComoFa(_: Retorno | null, form: FormData): Promise<Retorno> {
  const s = await sessao();
  const ligar = form.get("ligar") === "1";
  const ate = ligar ? new Date(Date.now() + 2 * 3600_000).toISOString() : null;
  const { error } = await s.supabase.from("perfis").update({ testar_como_fa_ate: ate }).eq("id", s.uid);
  if (error) return { ok: false, msg: error.message };
  revalidatePath("/painel/conta");
  return {
    ok: true,
    msg: ligar
      ? "Pronto: por 2 horas, o que você fizer nos links conta como fã e vai para o Meta. Abra o link de novo (ou recarregue) para valer."
      : "Voltou ao normal: seus acessos não contam.",
  };
}
