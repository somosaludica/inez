import { NextResponse, type NextRequest } from "next/server";
import { sessao } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { graph, lerState, retornoDe, trocarCodigo } from "@/lib/graph";

export const dynamic = "force-dynamic";

/** Volta do login do Facebook: guarda o acesso (só no servidor) e leva para escolher as contas. */
export async function GET(req: NextRequest) {
  const destino = (q: string) => {
    const r = NextResponse.redirect(new URL(`/painel/contas?${q}`, req.url));
    r.cookies.delete({ name: "inez-meta-nonce", path: "/api/meta" });
    return r;
  };
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return destino("erro=cancelado");
  const s = await sessao();
  const st = lerState(q.get("state") ?? "", req.cookies.get("inez-meta-nonce")?.value);
  if (!st || st.u !== s.uid) return destino("erro=state");
  const artista = s.artistas.find((a) => a.id === st.a);
  if (!artista) return destino("erro=artista");
  try {
    const { token, expira } = await trocarCodigo(q.get("code") ?? "", retornoDe(req.headers.get("host")));
    const eu = await graph<{ id: string; name?: string }>("me", token, { fields: "id,name" });
    const admin = adminClient();
    // Unified login: cada login gera um acesso (de sistema, sem validade) para o portfólio que a pessoa escolheu.
    // Por isso um acesso novo NÃO substitui os antigos: conexões de outros artistas continuam com o acesso delas.
    const { data: novo, error } = await admin
      .from("tokens_externos")
      .insert({ conta_id: artista.conta_id, rede: "meta_ads", usuario_externo: `${eu.name ?? ""} (${eu.id})`, token, expira_em: expira?.toISOString() ?? null, criado_por: s.uid })
      .select("id")
      .single();
    if (error || !novo) return destino("erro=salvar");
    // Limpa acessos antigos desta pessoa que nenhuma conexão usa. Os 3 mais recentes ficam: Instagram e anúncios têm logins separados.
    const { data: velhos } = await admin.from("tokens_externos").select("id").eq("criado_por", s.uid).eq("rede", "meta_ads").neq("id", novo.id).not("usuario_externo", "like", "manual:%").order("criado_em", { ascending: false });
    for (const v of (velhos ?? []).slice(3)) {
      const { count } = await admin.from("conexoes").select("id", { count: "exact", head: true }).eq("token_id", v.id);
      if (!count) await admin.from("tokens_externos").delete().eq("id", v.id);
    }
    return destino("ok=1");
  } catch (e) {
    return destino(`erro=meta&msg=${encodeURIComponent(e instanceof Error ? e.message.slice(0, 160) : "erro")}`);
  }
}
