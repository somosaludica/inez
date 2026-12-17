/** Números e datas no jeito brasileiro. */
const int = new Intl.NumberFormat("pt-BR");
const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const curto = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export const n = (v: unknown) => int.format(Number(v) || 0);
export const brl = (v: unknown) => real.format(Number(v) || 0);
export const porcento = (v: number) => (Number.isFinite(v) ? pct.format(v) : "—");
export const compacto = (v: unknown) => curto.format(Number(v) || 0);

export function divisao(a: unknown, b: unknown): number {
  const x = Number(a) || 0;
  const y = Number(b) || 0;
  return y > 0 ? x / y : NaN;
}

export function dataCurta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? iso + "T12:00:00-03:00" : iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
}

export function dataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

/** Nome do estado pela sigla que a Vercel manda (SP, RJ...). */
export const UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo",
  GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba",
  PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul",
  RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};

export function nomePais(sigla: string): string {
  try {
    return new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(sigla) ?? sigla;
  } catch {
    return sigla;
  }
}

export const ORIGEM: Record<string, string> = {
  meta: "anúncio no Meta",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  google: "Google",
  whatsapp: "WhatsApp",
  direto: "link direto",
  "sem-origem": "sem origem (WhatsApp, link copiado)",
};
const REDE_META: Record<string, string> = { ig: "Instagram", instagram: "Instagram", fb: "Facebook", facebook: "Facebook", an: "Audience Network", msg: "Messenger", th: "Threads" };

/**
 * Nome legível da origem. O Meta acrescenta sozinho utm_source (ig, fb…) e utm_campaign (ID da campanha) ao link do anúncio,
 * e a origem chega como "ig-120239543758570365". Vira "anúncio no Instagram · nome da campanha" quando o nome é conhecido.
 */
export function nomeOrigem(o: string, campanhas?: Record<string, string>): string {
  if (ORIGEM[o]) return ORIGEM[o];
  const m = o.match(/^([a-z]+)-(\d{10,})$/);
  if (m && REDE_META[m[1]]) {
    const nome = campanhas?.[m[2]];
    return `anúncio no ${REDE_META[m[1]]} · ${nome || `campanha ${m[2].slice(-6)}`}`;
  }
  return o;
}

export const MOTIVO: Record<string, string> = {
  previa: "pré-visualização de app (WhatsApp, Instagram…)",
  robo: "robô declarado",
  "sem-token": "chamada sem passar pela página",
  "sem-sinal": "abriu e saiu sem interagir",
  repeticao: "repetição em sequência",
  equipe: "equipe testando",
};
