/** Plataformas de música que a página do fã mostra, na ordem padrão. */
export const PLATAFORMAS = {
  spotify: "Spotify",
  "apple-music": "Apple Music",
  deezer: "Deezer",
  "youtube-music": "YouTube Music",
  youtube: "YouTube",
  "amazon-music": "Amazon Music",
  tidal: "Tidal",
} as const;

export type ChavePlataforma = keyof typeof PLATAFORMAS;

/**
 * Logos oficiais (kits de marca de cada plataforma) em public/plataformas/. Origem de cada arquivo: docs/logos-plataformas.md.
 * Plataforma sem arquivo aparece pelo nome, em texto. Não desenhar nem editar logo de terceiro.
 * - altura: altura na página, em px (selos precisam de no mínimo 30 px pela regra da Apple; usamos 36).
 * - escuro: versão para quando o botão fica preenchido por um destaque claro.
 * - mono: logo branco de uma cor só; sobre destaque claro vira preto (versão preta oficial da marca).
 * - selo: arte com fundo próprio (funciona em qualquer cor de destaque).
 */
export type Logo = { src: string; altura: number; escuro?: string; mono?: boolean; selo?: boolean };
export const LOGOS: Partial<Record<ChavePlataforma, Logo>> = {
  spotify: { src: "/plataformas/spotify.svg", altura: 30, mono: true },
  // Lockup branco pt-BR. A Apple autorizou a Lúdica (16/12) a usar o lockup junto de outros serviços, na ordem da INEZ.
  "apple-music": { src: "/plataformas/apple-music.svg", altura: 30, mono: true },
  youtube: { src: "/plataformas/youtube.png", altura: 24, escuro: "/plataformas/youtube-escuro.png" },
  "youtube-music": { src: "/plataformas/youtube-music.svg", altura: 36, selo: true },
};

export type PlataformaDoLink = { chave: string; url: string; auto?: boolean; ativo?: boolean };

export function nomePlataforma(chave: string): string {
  return (PLATAFORMAS as Record<string, string>)[chave] ?? chave;
}

export function ehPlataforma(chave: string): chave is ChavePlataforma {
  return chave in PLATAFORMAS;
}

/** Só endereços https das próprias plataformas (evita usar o link do fã para mandar a outro site). */
const HOSTS: Record<string, RegExp> = {
  spotify: /(^|\.)spotify\.com$|(^|\.)spotify\.link$/,
  "apple-music": /(^|\.)music\.apple\.com$|(^|\.)itunes\.apple\.com$/,
  deezer: /(^|\.)deezer\.com$|(^|\.)deezer\.page\.link$|(^|\.)link\.deezer\.com$/,
  "youtube-music": /(^|\.)music\.youtube\.com$/,
  youtube: /(^|\.)youtube\.com$|(^|\.)youtu\.be$/,
  "amazon-music": /(^|\.)music\.amazon\.[a-z.]+$|(^|\.)amazon\.[a-z.]+$/,
  tidal: /(^|\.)tidal\.com$/,
};

export function urlValida(chave: string, url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const re = HOSTS[chave];
    return re ? re.test(u.hostname.toLowerCase()) : false;
  } catch {
    return false;
  }
}

/** Playlist do artista: qualquer plataforma de música da lista. */
export function playlistValida(url: string): boolean {
  return Object.keys(HOSTS).some((k) => urlValida(k, url));
}

/** Plataformas que aparecem na página: ativas, com endereço válido, na ordem salva. */
export function plataformasVisiveis(lista: unknown): PlataformaDoLink[] {
  if (!Array.isArray(lista)) return [];
  return (lista as PlataformaDoLink[]).filter((p) => p && p.ativo !== false && ehPlataforma(p.chave) && urlValida(p.chave, p.url));
}

/** Junta o que a busca achou com o que já existe: o que foi digitado à mão (auto=false) não é trocado. */
export function montarPlataformas(achados: Record<string, string>, antes: PlataformaDoLink[] = []): PlataformaDoLink[] {
  return Object.keys(PLATAFORMAS).map((chave) => {
    const velho = antes.find((p) => p.chave === chave);
    const auto = achados[chave];
    // Link digitado à mão vale mais que o achado automático.
    if (velho && velho.url && velho.auto === false) return velho;
    return { chave, url: auto ?? velho?.url ?? "", auto: Boolean(auto) || Boolean(velho?.auto), ativo: velho?.ativo ?? true };
  });
}
