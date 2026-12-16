import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { PODE, type Papel } from "./sessao-tipos";

export { PODE, type Papel };

export type ArtistaResumo = {
  id: string;
  conta_id: string;
  slug: string;
  nome: string;
  chamar_como: string;
  pronome: string;
  imagem_url: string | null;
  playlist_url: string | null;
  pixel_id: string | null;
  cor_painel: string;
  cor_destaque: string;
  filtro_ligado: boolean;
  ativo: boolean;
};

export const COOKIE_ARTISTA = "inez-artista";
export const COOKIE_TEMA = "inez-tema";

/** Sessão do painel: quem é, de quais artistas, qual está aberto e com qual papel. */
export const sessao = cache(async () => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub as string | undefined;
  if (!uid) redirect("/entrar");

  const [{ data: perfil }, { data: membros }, { data: artistas }] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, testar_como_fa_ate").eq("id", uid).maybeSingle(),
    supabase.from("membros").select("conta_id, papel, artista_id").eq("user_id", uid),
    supabase
      .from("artistas")
      .select("id, conta_id, slug, nome, chamar_como, pronome, imagem_url, playlist_url, pixel_id, cor_painel, cor_destaque, filtro_ligado, ativo")
      .order("nome"),
  ]);

  // Quem foi criado antes das migrações (ex.: o primeiro dono) não ganhou perfil pelo gatilho: cria agora.
  let perfilOk = perfil;
  if (!perfilOk) {
    const { adminClient } = await import("./supabase/admin");
    const email = String(claims?.claims?.email ?? "");
    await adminClient().from("perfis").upsert({ id: uid, email }, { onConflict: "id", ignoreDuplicates: true });
    perfilOk = { id: uid, nome: "", email, testar_como_fa_ate: null };
  }

  const lista = (artistas ?? []) as ArtistaResumo[];
  const store = await cookies();
  const escolhido = store.get(COOKIE_ARTISTA)?.value;
  const atual = lista.find((a) => a.id === escolhido) ?? lista[0] ?? null;

  const papelEm = (a: ArtistaResumo | null): Papel | null => {
    if (!a) return null;
    const ms = (membros ?? []).filter((m) => m.conta_id === a.conta_id);
    if (ms.some((m) => m.papel === "dono")) return "dono";
    if (ms.some((m) => m.papel === "gestor")) return "gestor";
    if (ms.some((m) => m.papel === "artista" && m.artista_id === a.id)) return "artista";
    return null;
  };
  const donoDe = (membros ?? []).filter((m) => m.papel === "dono").map((m) => m.conta_id as string);

  return {
    supabase,
    uid,
    perfil: perfilOk,
    artistas: lista,
    atual,
    papel: papelEm(atual),
    donoDe,
    tema: store.get(COOKIE_TEMA)?.value === "claro" ? "claro" : "escuro",
  };
});

export type Sessao = Awaited<ReturnType<typeof sessao>>;

/** Para páginas que precisam de um artista aberto. */
export async function sessaoComArtista() {
  const s = await sessao();
  if (!s.atual || !s.papel) redirect("/painel/comecar");
  return { ...s, atual: s.atual, papel: s.papel };
}
