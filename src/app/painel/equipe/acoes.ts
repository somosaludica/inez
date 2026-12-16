"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { sessao, COOKIE_ARTISTA } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { slugDe, RESERVADOS } from "@/lib/slug";
import { SITE } from "@/lib/site";
import { criarConvite, CONVITE_VALE_DIAS } from "@/lib/convite";

type Retorno = { ok: boolean; msg: string; link?: string };

async function dono() {
  const s = await sessao();
  const conta = s.donoDe[0];
  if (!conta) throw new Error("Só o dono da conta faz isso.");
  return { s, conta };
}

export async function criarArtista(_: Retorno | null, form: FormData): Promise<Retorno> {
  let id = "";
  try {
    const { s, conta } = await dono();
    const nome = String(form.get("nome") ?? "").trim().slice(0, 80);
    const slug = slugDe(String(form.get("slug") ?? "") || nome, 40);
    if (!nome) return { ok: false, msg: "Escreva o nome do artista." };
    if (slug.length < 2 || RESERVADOS.has(slug)) return { ok: false, msg: "Esse endereço não pode ser usado. Escolha outro." };
    // Sem .select() no insert: a regra de leitura ainda não enxerga o artista dentro do próprio insert.
    const { error } = await s.supabase.from("artistas").insert({ conta_id: conta, nome, slug });
    if (error) return { ok: false, msg: error.code === "23505" ? "Já existe um artista com esse endereço." : error.message };
    const { data } = await s.supabase.from("artistas").select("id").eq("slug", slug).single();
    if (!data) return { ok: false, msg: "Artista criado, mas não consegui abrir. Recarregue a página." };
    id = data.id;
    (await cookies()).set(COOKIE_ARTISTA, id, { path: "/", maxAge: 365 * 86400, sameSite: "lax", httpOnly: true, secure: true });
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
  revalidatePath("/painel", "layout");
  redirect("/painel/ajustes");
}

/**
 * Convite: cria o login (se ainda não existir), dá o papel e gera um link de acesso de uso único.
 * O link aparece na tela para a Lúdica mandar pelo canal que preferir (não sai e-mail automático).
 */
export async function convidar(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const { s, conta } = await dono();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const papel = String(form.get("papel") ?? "");
    const artista = String(form.get("artista") ?? "") || null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, msg: "Confira o e-mail." };
    if (!["dono", "gestor", "artista"].includes(papel)) return { ok: false, msg: "Escolha o papel." };
    if (papel === "artista" && !s.artistas.some((a) => a.id === artista && a.conta_id === conta)) return { ok: false, msg: "Escolha qual artista essa pessoa vê." };

    const admin = adminClient();
    // Acha o login pelo e-mail; se não existir, cria (já confirmado, sem senha: a pessoa cria pelo convite).
    let uid = "";
    const { data: perfil } = await admin.from("perfis").select("id").ilike("email", email).maybeSingle();
    if (perfil) uid = perfil.id;
    if (!uid) {
      const novo = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (novo.data.user) uid = novo.data.user.id;
      else if (/already|exists|registered/i.test(novo.error?.message ?? "")) {
        // Login criado antes (por um convite antigo) mas ainda sem perfil: procura na lista de logins.
        for (let pagina = 1; pagina <= 10 && !uid; pagina++) {
          const { data } = await admin.auth.admin.listUsers({ page: pagina, perPage: 200 });
          uid = data.users.find((u) => u.email?.toLowerCase() === email)?.id ?? "";
          if (!data.users.length) break;
        }
      }
      if (!uid) return { ok: false, msg: `Não deu para criar o acesso: ${novo.error?.message ?? "erro"}` };
    }
    await darPapel(s, conta, uid, papel, papel === "artista" ? artista : null);
    revalidatePath("/painel/equipe");
    const link = `${SITE}/convite/${criarConvite(uid)}`;
    return {
      ok: true,
      msg: `Pronto. Mande este link para a pessoa: ela cria a própria senha e entra. Vale ${CONVITE_VALE_DIAS} dias e uma vez só.${perfil ? " (Ela já tinha login: o link serve para criar uma senha nova.)" : ""}`,
      link,
    };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

async function darPapel(s: Awaited<ReturnType<typeof sessao>>, conta: string, uid: string, papel: string, artista: string | null) {
  const { data: tem } = await s.supabase.from("membros").select("id").eq("conta_id", conta).eq("user_id", uid).eq("papel", papel).maybeSingle();
  if (tem && papel !== "artista") return;
  const { error } = await s.supabase.from("membros").insert({ conta_id: conta, user_id: uid, papel, artista_id: artista });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function removerMembro(form: FormData) {
  const { s } = await dono();
  const id = String(form.get("id") ?? "");
  const { data: m } = await s.supabase.from("membros").select("user_id, papel").eq("id", id).maybeSingle();
  if (m && !(m.user_id === s.uid && m.papel === "dono")) await s.supabase.from("membros").delete().eq("id", id);
  revalidatePath("/painel/equipe");
}
