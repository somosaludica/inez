/**
 * Link de playlist: o ouvinte cai na playlist do artista já tocando a primeira música.
 * O Spotify não toca playlist sozinho pelo link, mas toca uma faixa. O truque é abrir a
 * primeira faixa "dentro" da playlist (context=spotify:playlist:ID): ela começa a tocar
 * e, quando acaba, a playlist segue. Vale no app do celular; no computador o Spotify só abre.
 */

const RE_PLAYLIST = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:user\/[^/]+\/)?playlist\/([A-Za-z0-9]{22})/i;
const RE_CONTEXTO = /context=spotify(?::|%3A)playlist(?::|%3A)([A-Za-z0-9]{22})/i;

/** ID da playlist num link do Spotify (open.spotify.com/playlist/ID). */
export function idPlaylistSpotify(url: string): string | null {
  return url.trim().match(RE_PLAYLIST)?.[1] ?? null;
}

/** ID da playlist guardada num link que toca a primeira faixa (…?context=spotify:playlist:ID). */
export function playlistDoDestino(url: string | null | undefined): string | null {
  return String(url ?? "").match(RE_CONTEXTO)?.[1] ?? null;
}

/** Endereço que abre a faixa tocando, dentro da playlist. */
export function linkQueToca(faixa: string, playlist: string): string {
  return `https://open.spotify.com/track/${faixa}?context=spotify:playlist:${playlist}`;
}

export type Faixa = { id: string; titulo: string; artista: string };
export type Playlist = { id: string; nome: string; capa: string; dono: string; primeira: Faixa | null; faixas: Faixa[] };

/** Lê nome, capa e primeira faixa de uma playlist pública do Spotify, pela página de incorporação (sem credencial). */
export async function lerPlaylistSpotify(id: string): Promise<Playlist | null> {
  try {
    const r = await fetch(`https://open.spotify.com/embed/playlist/${encodeURIComponent(id)}`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; INEZ/1.0)", "accept-language": "pt-BR" },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!r.ok) return null;
    const html = await r.text();
    const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/s);
    if (!m) return null;
    const e = JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity;
    if (!e) return null;
    const faixas = (e.trackList ?? []) as { uri?: string; title?: string; subtitle?: string; isPlayable?: boolean }[];
    // Só faixas que dá para tocar (uma faixa fora do catálogo no topo não deve travar o link).
    const tocaveis: Faixa[] = faixas
      .filter((t) => /^spotify:track:[A-Za-z0-9]{22}$/.test(t.uri ?? "") && t.isPlayable !== false)
      .map((t) => ({ id: t.uri!.split(":")[2], titulo: String(t.title ?? ""), artista: String(t.subtitle ?? "").split(",")[0].trim() }));
    const capas = (e.coverArt?.sources ?? e.visualIdentity?.image ?? []) as { url?: string; width?: number | null }[];
    const capa = [...capas].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? "";
    return {
      id,
      nome: String(e.name ?? e.title ?? "").trim(),
      capa,
      dono: String(e.subtitle ?? e.authors?.[0]?.name ?? "").trim(),
      primeira: tocaveis[0] ?? null,
      faixas: tocaveis.slice(0, 100),
    };
  } catch {
    return null;
  }
}
