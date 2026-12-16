/**
 * Quem é o visitante e de onde veio. Funções puras (testadas em tests/acesso.test.ts).
 * Portado do plugin INES (tracker.php, landing.php e settings.php), sem mudar a regra.
 */

export type Contexto = { origem: string; pago: boolean; campanha: string; anuncio: string };

/** Origem legível: minúsculas, sem acento, só letras, números, - e _. */
export function limparOrigem(valor: string | null | undefined): string {
  let v = String(valor ?? "").toLowerCase();
  v = v.normalize("NFD").replace(/[̀-ͯ]/g, "");
  v = v.replace(/[^a-z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  return v || "direto";
}

/**
 * Origem da visita, lida do próprio endereço: ?src= tem prioridade, depois utm_source (+ utm_campaign),
 * por fim quem chega com fbclid (clique em anúncio ou post do Meta) vira "meta".
 * Nada disso é pedido ao artista: é o que a plataforma já coloca no link.
 */
export function detectarContexto(q: URLSearchParams): Contexto {
  let src = q.get("src") ?? "";
  if (!src && q.get("utm_source")) src = q.get("utm_source") + (q.get("utm_campaign") ? "-" + q.get("utm_campaign") : "");
  if (!src && q.get("fbclid")) src = "meta";
  if (!src && q.get("ttclid")) src = "tiktok";
  if (!src && q.get("gclid")) src = "google";
  const origem = limparOrigem(src);
  const meio = (q.get("utm_medium") ?? "").toLowerCase();
  const pago =
    Boolean(q.get("fbclid") && meio !== "organic") ||
    Boolean(q.get("gclid") || q.get("ttclid")) ||
    ["cpc", "paid", "paid-social", "paid_social", "ads", "anuncio"].includes(meio) ||
    /^(ads|anuncio|trafego)/.test(origem);
  return {
    origem,
    pago,
    campanha: (q.get("utm_campaign") ?? "").slice(0, 100),
    anuncio: (q.get("utm_content") ?? "").slice(0, 100),
  };
}

/** Motivo para barrar pelo navegador declarado ("" = passa). */
export function motivoPeloNavegador(ua: string): string {
  if (!ua) return "robo";
  if (/facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp\/|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview|preview|embedly|iframely|snapchat/i.test(ua)) {
    return "previa";
  }
  if (/bot|crawl|spider|slurp|headless|phantom|lighthouse|pingdom|uptime|monitor|curl|wget|python|httpclient|okhttp|go-http|java\/|node-fetch|axios|scrapy/i.test(ua)) {
    return "robo";
  }
  return "";
}

export function aparelho(ua: string): string {
  if (/iPad|Tablet|PlayBook|Silk|Kindle|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(ua)) return "mobile";
  return "desktop";
}

/** De onde a página foi aberta: dentro de qual app, ou no navegador. */
export function appDeOrigem(ua: string): string {
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
  if (/musical_ly|TikTok|Bytedance/i.test(ua)) return "tiktok";
  if (/WhatsApp/i.test(ua)) return "whatsapp";
  return "navegador";
}

export function sistema(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macOS";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux/i.test(ua)) return "Linux";
  return "";
}

/** IP na tela: só o começo. 177.32.10.4 → 177.32.•••.•••; IPv6 fica com os dois primeiros grupos. */
export function mascararIp(ip: string): string {
  if (!ip) return "";
  if (ip.includes(".")) {
    const p = ip.split(".");
    return p.length === 4 ? `${p[0]}.${p[1]}.•••.•••` : "";
  }
  const g = ip.split(":").filter(Boolean);
  return g.length >= 2 ? `${g[0]}:${g[1]}:•••` : "";
}

/** Domínio de quem mandou a visita, sem www/m/l. Vazio quando é o próprio site. */
export function hostDeReferencia(ref: string, proprio: string): string {
  try {
    const h = new URL(ref).hostname.toLowerCase().replace(/^(www\.|m\.|l\.|lm\.)/, "");
    return h === proprio ? "" : h.slice(0, 100);
  } catch {
    return "";
  }
}

/**
 * Quando a URL não diz a origem, o app em que a página abriu diz.
 * WhatsApp e link copiado no navegador ficam como "sem-origem": não dá para saber, e a INEZ não chuta.
 */
export function origemFinal(ctx: Contexto, app: string, referencia: string): string {
  if (ctx.origem !== "direto") return ctx.origem;
  if (app === "instagram" || app === "facebook" || app === "tiktok") return app;
  if (referencia) return limparOrigem(referencia.split(".").slice(-2, -1)[0] || referencia);
  return "sem-origem";
}

/** event_id que vem do navegador: só caracteres seguros. */
export function limparEid(eid: string | null | undefined): string {
  return String(eid ?? "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 48);
}
