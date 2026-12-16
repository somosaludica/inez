export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://inez.somosaludica.com").replace(/\/$/, "");
export const linkPublico = (artista: string, musica: string) => `${SITE}/${artista}/${musica}`;
