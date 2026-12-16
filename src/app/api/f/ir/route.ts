import { NextResponse, type NextRequest } from "next/server";
import { avisarMeta, classificar, contextoDoAviso, gravarAcesso, linkPorId } from "@/lib/registro";
import { plataformasVisiveis, playlistValida } from "@/lib/plataformas";
import { aparelho } from "@/lib/acesso";
import { playlistDoDestino } from "@/lib/playlist";

export const dynamic = "force-dynamic";

/**
 * Clique: registra e leva para a plataforma. Quem clica sempre chega, contando ou não.
 * a=playlist: leva para a playlist do artista (tela de retorno).
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const achado = await linkPorId(q.get("l") ?? "");
  if (!achado) return NextResponse.redirect(new URL("/", req.url), { status: 302 });
  const { link, artista } = achado;

  const playlist = q.get("a") === "playlist";
  let destino = "";
  let plataforma = (q.get("p") ?? "").slice(0, 32);
  if (playlist) {
    destino = artista.playlist_url && playlistValida(artista.playlist_url) ? artista.playlist_url : "";
    plataforma = "playlist";
  } else {
    destino = plataformasVisiveis(link.plataformas).find((p) => p.chave === plataforma)?.url ?? "";
  }
  const pagina = new URL(`/${artista.slug}/${link.slug}`, req.url);
  if (!destino) return NextResponse.redirect(pagina, { status: 302 });

  const ctx = contextoDoAviso(q);
  const { status, motivo } = classificar(req, ctx.token, artista.filtro_ligado);
  const id = await gravarAcesso(req, link, {
    tipo: playlist ? "playlist" : "clique",
    plataforma,
    origem: ctx.origem,
    pago: ctx.pago,
    campanha: ctx.campanha,
    anuncio: ctx.anuncio,
    eid: ctx.eid,
    status,
    motivo,
  });

  if (status === "ok" && id) {
    const urlEvento = new URL(pagina);
    if (ctx.origem && ctx.origem !== "direto") urlEvento.searchParams.set("src", ctx.origem);
    avisarMeta(req, artista.id, playlist ? "SeguirPlaylist" : "Ouvir", ctx.eid, urlEvento.toString(), {
      plataforma,
      content_name: link.titulo,
      content_ids: [link.id],
    });
  }

  // Link de playlist no computador: o Spotify de desktop e o web não abrem "música dentro da playlist"
  // (mostram só a música). Lá o melhor é abrir a própria playlist; no celular segue abrindo a música tocando.
  const idPl = playlistDoDestino(destino);
  if (idPl && aparelho(req.headers.get("user-agent") ?? "") === "desktop") destino = `https://open.spotify.com/playlist/${idPl}`;

  const res = NextResponse.redirect(destino, { status: 302 });
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  return res;
}
