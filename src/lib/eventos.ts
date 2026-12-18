/** Nomes dos eventos e metas do Meta, para tela (serve no servidor e no navegador). */

const NOMES: Record<string, string> = {
  reach: "alcance",
  impressions: "impressões",
  link_click: "cliques no link",
  link_clicks: "cliques no link",
  landing_page_view: "visualizações da página",
  landing_page_views: "visualizações da página",
  post_engagement: "engajamentos",
  video_view: "visualizações de vídeo",
  thruplay: "ThruPlays",
  profile_visit: "visitas ao perfil",
};

/** Nome curto do evento contado (ex.: "offsite_conversion.fb_pixel_custom.Ouvir" → "Ouvir"; "reach" → "alcance"). */
export function nomeEvento(e: string | undefined): string {
  if (!e) return "";
  if (/^offsite_conversion\.custom\.\d+$/.test(e)) return "conversão personalizada";
  // "(total de eventos personalizados)" é o mesmo evento, lido de outro campo do Meta: o nome mostrado é um só.
  const fim = (e.replace(/ \(total de eventos personalizados\)$/, "").split(".").pop() ?? e).replace(/^fb_pixel_/, "");
  return NOMES[fim.toLowerCase()] ?? fim.replace(/_/g, " ");
}

