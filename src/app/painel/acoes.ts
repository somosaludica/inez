"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { COOKIE_ARTISTA, COOKIE_TEMA } from "@/lib/sessao";
import { createClient } from "@/lib/supabase/server";

const ANO = 365 * 86400;

export async function trocarArtista(form: FormData) {
  const id = String(form.get("artista") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) (await cookies()).set(COOKIE_ARTISTA, id, { path: "/", maxAge: ANO, sameSite: "lax", httpOnly: true, secure: true });
  revalidatePath("/painel", "layout");
}

export async function trocarTema(form: FormData) {
  const tema = form.get("tema") === "claro" ? "claro" : "escuro";
  (await cookies()).set(COOKIE_TEMA, tema, { path: "/", maxAge: ANO, sameSite: "lax", secure: true });
  revalidatePath("/painel", "layout");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}
