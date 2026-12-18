import "server-only";

/**
 * Busca automática dos links nas plataformas (portado do plugin, lookup.php).
 * Entrada: ISRC (faixa), UPC (álbum/EP) ou um link de faixa/álbum do Spotify, Deezer ou Apple Music.
 * - Deezer: api.deezer.com (grátis, sem chave) → ISRC, título, artista, capa e UPC do álbum.
 * - Apple Music: iTunes Lookup pelo UPC; plano B por título + artista.
 * - Spotify: busca "isrc:"/"upc:" só com credencial (SPOTIFY_CLIENT_ID/SECRET); sem ela, lê o título público.
 * YouTube Music, YouTube, Amazon Music e Tidal não têm busca pública por ISRC: ficam manuais.
 */

export type Achado = {
  tipo: "faixa" | "album";
  isrc: string;
  upc: string;
  titulo: string;
  artista: string;
  capa: string;
  lancamento: string;
  links: Record<string, string>;
  mensagem: string;
};

const UA = "INEZ/1.0 (+https://inez.somosaludica.com)";

async function json<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(url, { ...init, headers: { "user-agent": UA, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export function normalizarIsrc(v: string): string {
  const s = String(v ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(s) ? s : "";
}
export function normalizarUpc(v: string): string {
  const s = String(v ?? "").replace(/\D/g, "");
  return /^\d{12,14}$/.test(s) ? s : "";
}
export function normalizarTitulo(t: string): string {
  return String(t ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s*[([](feat|ft|with|part)\.?[^)\]]*[)\]]/g, "")
    .replace(/\s+-\s+(feat|ft)\.?.*$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
const mesmoArtista = (a: string, b: string) => {
  const x = normalizarTitulo(a);
  const y = normalizarTitulo(b);
  return Boolean(x && y && (x.includes(y) || y.includes(x)));
};
const limparApple = (u: string) => {
  try {
    const x = new URL(u);
    x.searchParams.delete("uo");
    return x.toString();
  } catch {
    return u;
  }
};

/* ---------- Spotify (opcional) ---------- */
let tokenSpotify: { v: string; ate: number } | null = null;
async function spotify<T = Record<string, unknown>>(caminho: string): Promise<T | null> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const seg = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !seg) return null;
  if (!tokenSpotify || tokenSpotify.ate < Date.now()) {
    const t = await json<{ access_token?: string; expires_in?: number }>("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${id}:${seg}`).toString("base64"), "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!t?.access_token) return null;
    tokenSpotify = { v: t.access_token, ate: Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000 };
  }
  return json<T>("https://api.spotify.com/v1/" + caminho.replace(/^\//, ""), { headers: { Authorization: `Bearer ${tokenSpotify.v}` } });
}

/** Título, artista, capa e lançamento públicos de um item do Spotify (sem credencial), pela página de incorporação. */
async function spotifyPublico(tipo: "track" | "album", id: string): Promise<{ titulo: string; artista: string; capa: string; lancamento: string }> {
  const nada = { titulo: "", artista: "", capa: "", lancamento: "" };
  try {
    const r = await fetch(`https://open.spotify.com/embed/${tipo}/${encodeURIComponent(id)}`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; INEZ/1.0)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return nada;
    const html = await r.text();
    const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/s);
    if (m) {
      const e = JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity ?? {};
      // A maior imagem disponível (a página traz 64, 300 e 640 px).
      const capas = (e.coverArt?.sources ?? e.visualIdentity?.image ?? []) as { url?: string; maxWidth?: number; width?: number }[];
      const capa = [...capas].sort((x, y) => (y.maxWidth ?? y.width ?? 0) - (x.maxWidth ?? x.width ?? 0))[0]?.url ?? "";
      return {
        titulo: e.name ?? e.title ?? "",
        artista: e.artists?.[0]?.name ?? String(e.subtitle ?? "").split(",")[0].trim(),
        capa: /^https:\/\//.test(capa) ? capa : "",
        lancamento: String(e.releaseDate?.isoString ?? "").slice(0, 10),
      };
    }
  } catch {}
  return nada;
}

async function resolverCurto(url: string): Promise<string> {
  if (!/^https?:\/\/(spotify\.link|link\.deezer\.com|deezer\.page\.link|dzr\.page\.link)\//i.test(url)) return url;
  try {
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
    return r.headers.get("location") || url;
  } catch {
    return url;
  }
}

type DeezerTrack = { id?: number; title?: string; isrc?: string; link?: string; release_date?: string; track_position?: number; error?: unknown; artist?: { name?: string }; album?: { id?: number; cover_xl?: string } };
type DeezerAlbum = { id?: number; title?: string; upc?: string; link?: string; release_date?: string; cover_xl?: string; error?: unknown; artist?: { name?: string } };
type ItunesItem = { wrapperType?: string; trackName?: string; artistName?: string; trackViewUrl?: string; trackNumber?: number; collectionName?: string; collectionViewUrl?: string };

async function appleDoUpc(upc: string, titulo: string, posicao: number): Promise<string> {
  const r = await json<{ results?: ItunesItem[] }>(`https://itunes.apple.com/lookup?country=br&entity=song&limit=200&upc=${encodeURIComponent(upc)}`);
  const faixas = (r?.results ?? []).filter((x) => x.wrapperType === "track");
  const porNome = faixas.find((s) => normalizarTitulo(s.trackName ?? "") === normalizarTitulo(titulo));
  if (porNome?.trackViewUrl) return limparApple(porNome.trackViewUrl);
  const porPos = posicao ? faixas.find((s) => s.trackNumber === posicao) : undefined;
  if (porPos?.trackViewUrl) return limparApple(porPos.trackViewUrl);
  return faixas.length === 1 && faixas[0].trackViewUrl ? limparApple(faixas[0].trackViewUrl) : "";
}

async function appleBusca(titulo: string, artista: string): Promise<string> {
  const r = await json<{ results?: ItunesItem[] }>(`https://itunes.apple.com/search?country=br&entity=song&limit=10&term=${encodeURIComponent(`${artista} ${titulo}`)}`);
  const s = (r?.results ?? []).find((x) => normalizarTitulo(x.trackName ?? "") === normalizarTitulo(titulo) && mesmoArtista(x.artistName ?? "", artista));
  return s?.trackViewUrl ? limparApple(s.trackViewUrl) : "";
}

/** Faixa: todas as plataformas pelo ISRC. */
async function porIsrc(isrc: string, base: Partial<Achado> = {}): Promise<Achado> {
  const a: Achado = { tipo: "faixa", isrc, upc: "", titulo: base.titulo ?? "", artista: base.artista ?? "", capa: "", lancamento: "", links: { ...(base.links ?? {}) }, mensagem: "" };
  const t = await json<DeezerTrack>(`https://api.deezer.com/track/isrc:${encodeURIComponent(isrc)}`);
  if (t && !t.error && t.id) {
    a.links.deezer = `https://www.deezer.com/track/${t.id}`;
    a.titulo = t.title ?? a.titulo;
    a.artista = t.artist?.name ?? a.artista;
    a.lancamento = t.release_date ?? "";
    a.capa = t.album?.cover_xl ?? "";
    if (t.album?.id) {
      const al = await json<DeezerAlbum>(`https://api.deezer.com/album/${t.album.id}`);
      a.upc = String(al?.upc ?? "").replace(/\D/g, "");
      if (a.upc) {
        const ap = await appleDoUpc(a.upc, a.titulo, t.track_position ?? 0);
        if (ap) a.links["apple-music"] = ap;
      }
    }
  }
  if (!a.links["apple-music"] && a.titulo) {
    const ap = await appleBusca(a.titulo, a.artista);
    if (ap) a.links["apple-music"] = ap;
  }
  const sp = await spotify<{ tracks?: { items?: { name: string; external_urls: { spotify: string }; artists: { name: string }[]; album: { images: { url: string }[] } }[] } }>(
    `search?type=track&limit=5&q=${encodeURIComponent("isrc:" + isrc)}`,
  );
  const item = sp?.tracks?.items?.[0];
  if (item) {
    a.links.spotify = item.external_urls.spotify;
    a.titulo ||= item.name;
    a.artista ||= item.artists?.[0]?.name ?? "";
    a.capa ||= item.album?.images?.[0]?.url ?? "";
  }
  return a;
}

/** Álbum/EP: pelo UPC. */
async function porUpc(upc: string, base: Partial<Achado> = {}): Promise<Achado> {
  const a: Achado = { tipo: "album", isrc: "", upc, titulo: base.titulo ?? "", artista: base.artista ?? "", capa: "", lancamento: "", links: { ...(base.links ?? {}) }, mensagem: "" };
  const al = await json<DeezerAlbum>(`https://api.deezer.com/album/upc:${encodeURIComponent(upc)}`);
  if (al && !al.error && al.id) {
    a.links.deezer = `https://www.deezer.com/album/${al.id}`;
    a.titulo = al.title ?? a.titulo;
    a.artista = al.artist?.name ?? a.artista;
    a.capa = al.cover_xl ?? "";
    a.lancamento = al.release_date ?? "";
  }
  const r = await json<{ results?: ItunesItem[] }>(`https://itunes.apple.com/lookup?country=br&upc=${encodeURIComponent(upc)}`);
  const col = (r?.results ?? []).find((x) => x.collectionViewUrl);
  if (col?.collectionViewUrl) {
    a.links["apple-music"] = limparApple(col.collectionViewUrl);
    a.titulo ||= col.collectionName ?? "";
    a.artista ||= col.artistName ?? "";
  } else if (a.titulo) {
    const s = await json<{ results?: ItunesItem[] }>(`https://itunes.apple.com/search?country=br&entity=album&limit=10&term=${encodeURIComponent(`${a.artista} ${a.titulo}`.trim())}`);
    const x = (s?.results ?? []).find((y) => normalizarTitulo(y.collectionName ?? "") === normalizarTitulo(a.titulo) && (!a.artista || mesmoArtista(y.artistName ?? "", a.artista)));
    if (x?.collectionViewUrl) a.links["apple-music"] = limparApple(x.collectionViewUrl);
  }
  const sp = await spotify<{ albums?: { items?: { external_urls: { spotify: string }; images: { url: string }[] }[] } }>(`search?type=album&limit=5&q=${encodeURIComponent("upc:" + upc)}`);
  const item = sp?.albums?.items?.[0];
  if (item) {
    a.links.spotify = item.external_urls.spotify;
    a.capa ||= item.images?.[0]?.url ?? "";
  }
  return a;
}

/** Entrada colada no painel: ISRC, UPC ou link. */
export async function buscarMusica(entrada: string, artistaPadrao = ""): Promise<Achado> {
  const bruto = String(entrada ?? "").trim();
  const isrc = normalizarIsrc(bruto);
  if (isrc) return finalizar(await porIsrc(isrc));
  const upc = normalizarUpc(bruto);
  if (upc) return finalizar(await porUpc(upc));

  const url = await resolverCurto(bruto);
  const vazio = (): Achado => ({ tipo: "faixa", isrc: "", upc: "", titulo: "", artista: "", capa: "", lancamento: "", links: {}, mensagem: "" });

  // Deezer
  let m = url.match(/deezer\.com\/(?:[a-z]{2}\/)?track\/(\d+)/i);
  if (m) {
    const t = await json<DeezerTrack>(`https://api.deezer.com/track/${m[1]}`);
    const i = normalizarIsrc(t?.isrc ?? "");
    if (i) return finalizar(await porIsrc(i, { links: { deezer: `https://www.deezer.com/track/${m[1]}` } }));
  }
  m = url.match(/deezer\.com\/(?:[a-z]{2}\/)?album\/(\d+)/i);
  if (m) {
    const al = await json<DeezerAlbum>(`https://api.deezer.com/album/${m[1]}`);
    const u = normalizarUpc(al?.upc ?? "");
    if (u) return finalizar(await porUpc(u, { links: { deezer: `https://www.deezer.com/album/${m[1]}` } }));
  }

  // Spotify
  m = url.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album)\/([A-Za-z0-9]+)/i);
  if (m) {
    const tipo = m[1].toLowerCase() as "track" | "album";
    const link = `https://open.spotify.com/${tipo}/${m[2]}`;
    if (tipo === "track") {
      const t = await spotify<{ name: string; external_ids?: { isrc?: string }; artists: { name: string }[] }>(`tracks/${m[2]}`);
      const i = normalizarIsrc(t?.external_ids?.isrc ?? "");
      if (i) return finalizar(await porIsrc(i, { links: { spotify: link } }));
      const pub = await spotifyPublico("track", m[2]);
      if (t) Object.assign(pub, { titulo: t.name, artista: t.artists?.[0]?.name ?? pub.artista });
      const viaDeezer = await isrcPorTitulo(pub.titulo, pub.artista || artistaPadrao);
      if (viaDeezer) {
        const a = await porIsrc(viaDeezer, { links: { spotify: link } });
        a.capa ||= pub.capa;
        return finalizar(a);
      }
      // Ainda não está no Deezer (comum no dia do lançamento): fica com o que o Spotify mostra, capa inclusive.
      const a = { ...vazio(), titulo: pub.titulo, artista: pub.artista, capa: pub.capa, lancamento: pub.lancamento, links: { spotify: link } };
      const novo = pub.lancamento && Date.now() - Date.parse(pub.lancamento + "T12:00:00Z") < 3 * 86400_000;
      if (novo) a.mensagem = "Lançamento recente: as outras plataformas ainda não aparecem na busca. A INEZ tenta de novo sozinha a cada 6 horas nos primeiros dias.";
      return finalizar(a);
    }
    const al = await spotify<{ name: string; external_ids?: { upc?: string }; artists: { name: string }[] }>(`albums/${m[2]}`);
    const u = normalizarUpc(al?.external_ids?.upc ?? "");
    if (u) return finalizar(await porUpc(u, { links: { spotify: link } }));
    const pub = await spotifyPublico("album", m[2]);
    if (al) Object.assign(pub, { titulo: al.name, artista: al.artists?.[0]?.name ?? pub.artista });
    const d = await json<{ data?: { id: number; title: string; artist: { name: string } }[] }>(
      `https://api.deezer.com/search/album?limit=10&q=${encodeURIComponent(`${pub.artista || artistaPadrao} ${pub.titulo}`)}`,
    );
    const hit = d?.data?.find((x) => normalizarTitulo(x.title) === normalizarTitulo(pub.titulo));
    if (hit) {
      const alb = await json<DeezerAlbum>(`https://api.deezer.com/album/${hit.id}`);
      const u2 = normalizarUpc(alb?.upc ?? "");
      if (u2) return finalizar(await porUpc(u2, { links: { spotify: link } }));
    }
    return finalizar({ ...vazio(), tipo: "album", titulo: pub.titulo, artista: pub.artista, capa: pub.capa, lancamento: pub.lancamento, links: { spotify: link } });
  }

  // Apple Music
  m = url.match(/music\.apple\.com\/.+?(?:[?&]i=(\d+)|\/song\/[^/]*\/?(\d+))/i);
  if (m) {
    const id = m[1] || m[2];
    const r = await json<{ results?: ItunesItem[] }>(`https://itunes.apple.com/lookup?country=br&id=${encodeURIComponent(id)}`);
    const x = r?.results?.[0];
    if (x?.trackName) {
      const i = await isrcPorTitulo(x.trackName, x.artistName ?? artistaPadrao);
      const base = { titulo: x.trackName, artista: x.artistName ?? "", links: { "apple-music": limparApple(x.trackViewUrl ?? url) } };
      if (i) return finalizar(await porIsrc(i, base));
      return finalizar({ ...vazio(), ...base });
    }
  }

  return { ...vazio(), mensagem: bruto ? "não consegui identificar a música a partir disso. Cole um ISRC, UPC ou link de Spotify, Deezer ou Apple Music." : "cole um ISRC, UPC ou link." };
}

/** Sem ISRC no link: procura no Deezer por artista + título e confere os dois. */
async function isrcPorTitulo(titulo: string, artista: string): Promise<string> {
  if (!titulo) return "";
  const r = await json<{ data?: { id: number; title: string; artist?: { name: string } }[] }>(`https://api.deezer.com/search?limit=10&q=${encodeURIComponent(`${artista} ${titulo}`)}`);
  for (const h of r?.data ?? []) {
    if (normalizarTitulo(h.title) === normalizarTitulo(titulo) && mesmoArtista(h.artist?.name ?? "", artista)) {
      const t = await json<DeezerTrack>(`https://api.deezer.com/track/${h.id}`);
      return normalizarIsrc(t?.isrc ?? "");
    }
  }
  // A busca do Deezer demora a indexar lançamentos (no dia, a faixa já está no catálogo do artista, mas não aparece na busca).
  // Então procura o artista pelo nome e olha os lançamentos dele.
  return isrcPeloCatalogo(titulo, artista);
}

async function isrcPeloCatalogo(titulo: string, artista: string): Promise<string> {
  if (!artista) return "";
  const r = await json<{ data?: { id: number; name: string }[] }>(`https://api.deezer.com/search/artist?limit=5&q=${encodeURIComponent(artista)}`);
  const art = (r?.data ?? []).find((a) => normalizarTitulo(a.name) === normalizarTitulo(artista));
  if (!art) return "";
  // O Deezer lista do mais novo para o mais antigo: os 10 primeiros cobrem os lançamentos recentes.
  // Álbum com o mesmo nome da música (single) vem primeiro.
  const albuns = await json<{ data?: { id: number; title: string }[] }>(`https://api.deezer.com/artist/${art.id}/albums?limit=10`);
  const lista = [...(albuns?.data ?? [])].sort((a, b) => Number(normalizarTitulo(b.title) === normalizarTitulo(titulo)) - Number(normalizarTitulo(a.title) === normalizarTitulo(titulo)));
  for (const al of lista) {
    const faixas = await json<{ data?: { id: number; title: string }[] }>(`https://api.deezer.com/album/${al.id}/tracks?limit=100`);
    const f = (faixas?.data ?? []).find((x) => normalizarTitulo(x.title) === normalizarTitulo(titulo));
    if (f) {
      const t = await json<DeezerTrack>(`https://api.deezer.com/track/${f.id}`);
      return normalizarIsrc(t?.isrc ?? "");
    }
  }
  return "";
}

function finalizar(a: Achado): Achado {
  const q = Object.keys(a.links).length;
  if (!a.mensagem) {
    a.mensagem = q
      ? `${a.tipo === "album" ? "álbum encontrado" : "encontrado"} em ${q} plataforma${q > 1 ? "s" : ""}`
      : a.isrc || a.upc
        ? "ainda não disponível nas plataformas (normal antes do lançamento)"
        : "não consegui identificar a música";
  }
  return a;
}
