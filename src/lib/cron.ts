import "server-only";
import { timingSafeEqual } from "node:crypto";

/** A Vercel chama os crons com "Authorization: Bearer <CRON_SECRET>". Sem isso, ninguém dispara. */
export function cronAutorizado(req: Request): boolean {
  const seg = process.env.CRON_SECRET;
  if (!seg || seg.length < 16) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${seg}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
