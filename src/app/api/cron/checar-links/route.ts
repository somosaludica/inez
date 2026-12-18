import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { plataformasVisiveis, type PlataformaDoLink } from "@/lib/plataformas";
import { lerPlaylistSpotify, linkQueToca, playlistDoDestino } from "@/lib/playlist";
import { cronAutorizado } from "@/lib/cron";
import { buscarMusica } from "@/lib/busca";
import { montarPlataformas } from "@/lib/plataformas";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Detector: abre o endereço de cada plataforma dos links no ar e anota se respondeu. */
export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new NextResponse("não", { status: 401 });
  const admin = adminClient();
  const { data: links } = await admin.from("smart_links").select("id, plataformas, entrada, isrc, upc, capa_url, criado_em, artistas(nome)").eq("no_ar", true).limit(300);
  let checados = 0;
  let playlists = 0;
  let rebuscados = 0;
  for (const l of links ?? []) {
    // Link de playlist: se o artista trocou a primeira música da playlist, o link passa a tocar a nova primeira.
    const sp = (l.plataformas as PlataformaDoLink[]).find((p) => p.chave === "spotify");
    const idPl = sp?.auto !== false ? playlistDoDestino(sp?.url) : null;
    if (idPl) {
      const pl = await lerPlaylistSpotify(idPl);
      const novo = pl?.primeira ? linkQueToca(pl.primeira.id, idPl) : null;
      if (novo && novo !== sp!.url) {
        const plataformas = (l.plataformas as PlataformaDoLink[]).map((p) => (p.chave === "spotify" ? { ...p, url: novo } : p));
        await admin.from("smart_links").update({ plataformas }).eq("id", l.id);
        l.plataformas = plataformas;
        playlists++;
      }
    }
    // Link novo (até 10 dias) com plataformas faltando ou sem capa: busca de novo. No dia do lançamento,
    // Deezer e Apple costumam demorar algumas horas para aparecer na busca. Não troca nada digitado à mão.
    const novo = Date.now() - Date.parse(String(l.criado_em)) < 10 * 86400_000;
    const faltando = (l.plataformas as PlataformaDoLink[]).filter((p) => p.url).length < 3 || !l.capa_url;
    if (!idPl && novo && faltando && (l.isrc || l.upc || l.entrada)) {
      try {
        const nome = (l.artistas as unknown as { nome?: string } | null)?.nome ?? "";
        const achado = await buscarMusica(l.isrc || l.upc || l.entrada || "", nome);
        const plataformas = montarPlataformas(achado.links, l.plataformas as PlataformaDoLink[]);
        await admin
          .from("smart_links")
          .update({ plataformas, capa_url: l.capa_url || achado.capa || null, isrc: l.isrc || achado.isrc || null, upc: l.upc || achado.upc || null })
          .eq("id", l.id);
        l.plataformas = plataformas;
        rebuscados++;
      } catch {
        /* tenta de novo na próxima rodada */
      }
    }
    const falhas: string[] = [];
    let pior = 200;
    const t0 = Date.now();
    for (const p of plataformasVisiveis(l.plataformas)) {
      try {
        const r = await fetch(p.url, { method: "GET", redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; INEZ-detector/1.0)" }, signal: AbortSignal.timeout(10_000) });
        // 404 e 410 = música tirada do ar. Outros códigos (403, 429) são bloqueio de robô, não link quebrado.
        if (r.status === 404 || r.status === 410) {
          falhas.push(`${p.chave} ${r.status}`);
          pior = r.status;
        }
        await r.body?.cancel();
      } catch {
        // Falha de rede pontual não conta como link quebrado.
      }
    }
    await admin.from("checagens").insert({ link_id: l.id, ok: falhas.length === 0, http: pior, ms: Date.now() - t0, erro: falhas.join(", ") });
    checados++;
  }
  return NextResponse.json({ checados, playlists_atualizadas: playlists, rebuscados });
}
