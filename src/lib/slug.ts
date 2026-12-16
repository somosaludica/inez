/** Endereço amigável: "Nem Lá, Nem Cá" → "nem-la-nem-ca". */
export function slugDe(texto: string, max = 80): string {
  return String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/** Caminhos que não podem ser nome de artista (são páginas da INEZ). */
export const RESERVADOS = new Set(["painel", "entrar", "auth", "api", "privacidade", "exclusao-de-dados", "termos", "fonts", "plataformas", "_next", "favicon-ico", "robots-txt", "sitemap-xml"]);
