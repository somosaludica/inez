import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Prova de que um aviso veio da página do fã: <hora em base36>.<equipe 0|1>.<assinatura>. Vale 24 horas.
 * Acesso direto ao endereço de clique, sem passar pela página, não tem prova e fica "barrado: sem-token".
 * O segredo é INEZ_SEGREDO (variável da Vercel, nunca no código).
 */
function segredo(): string {
  const s = process.env.INEZ_SEGREDO;
  if (!s || s.length < 32) throw new Error("INEZ_SEGREDO ausente ou curto (mínimo 32 caracteres)");
  return s;
}

function assinatura(ts: string, equipe: string): string {
  return createHmac("sha256", segredo()).update(`${ts}|${equipe}`).digest("hex").slice(0, 20);
}

export function criarToken(equipe: boolean, agora = Date.now()): string {
  const ts = Math.floor(agora / 1000).toString(36);
  const e = equipe ? "1" : "0";
  return `${ts}.${e}.${assinatura(ts, e)}`;
}

export function conferirToken(token: string | null | undefined, agora = Date.now()): { equipe: boolean } | null {
  const partes = String(token ?? "").split(".");
  if (partes.length !== 3 || !/^[0-9a-z]{1,10}$/.test(partes[0]) || !["0", "1"].includes(partes[1])) return null;
  const esperado = Buffer.from(assinatura(partes[0], partes[1]));
  const veio = Buffer.from(partes[2]);
  if (esperado.length !== veio.length || !timingSafeEqual(esperado, veio)) return null;
  const idade = agora / 1000 - parseInt(partes[0], 36);
  if (idade < -300 || idade > 86400) return null;
  return { equipe: partes[1] === "1" };
}

/** Identificador de quem não tem cookie: muda todo dia, não guarda IP. */
export function visitanteSemCookie(ip: string, ua: string, dia: string): string {
  return createHmac("sha256", segredo()).update(`${ip}|${ua}|${dia}`).digest("hex").slice(0, 16);
}
