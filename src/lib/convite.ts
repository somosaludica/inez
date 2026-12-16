import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Convite para criar a senha: <id do login>.<emitido em base36>.<assinatura>. Vale 7 dias e uma vez só
 * (depois de criar a senha, convites emitidos antes deixam de valer). Assinado com INEZ_SEGREDO.
 * Não depende do link de e-mail do Supabase, que expira em 1 hora.
 */
export const CONVITE_VALE_DIAS = 7;

function segredo(): string {
  const s = process.env.INEZ_SEGREDO;
  if (!s || s.length < 32) throw new Error("INEZ_SEGREDO ausente ou curto (mínimo 32 caracteres)");
  return s;
}

function assinar(uid: string, ts: string): string {
  return createHmac("sha256", segredo()).update(`convite|${uid}|${ts}`).digest("base64url").slice(0, 32);
}

export function criarConvite(uid: string, agora = Date.now()): string {
  const ts = Math.floor(agora / 1000).toString(36);
  return `${uid}.${ts}.${assinar(uid, ts)}`;
}

/** Confere assinatura e validade. Devolve o login e quando o convite foi emitido (ms). */
export function conferirConvite(token: string | null | undefined, agora = Date.now()): { uid: string; emitido: number } | null {
  const partes = String(token ?? "").split(".");
  if (partes.length !== 3) return null;
  const [uid, ts, sig] = partes;
  if (!/^[0-9a-f-]{36}$/.test(uid) || !/^[0-9a-z]{1,10}$/.test(ts)) return null;
  const a = Buffer.from(assinar(uid, ts));
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const emitido = parseInt(ts, 36) * 1000;
  if (!(emitido <= agora + 60_000) || agora - emitido > CONVITE_VALE_DIAS * 86400_000) return null;
  return { uid, emitido };
}
