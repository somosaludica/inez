import "server-only";
import type { NextRequest } from "next/server";
import { visitanteSemCookie } from "./token";

/**
 * Dados da requisição que a Vercel entrega: IP, país, estado e cidade aproximados.
 * Na Vercel o primeiro IP de x-forwarded-for é o do visitante (a Vercel sobrescreve o cabeçalho).
 */
export function ipDe(req: NextRequest | Request): string {
  const h = req.headers;
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = xff || h.get("x-real-ip") || "";
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : "";
}

export function geoDe(req: NextRequest | Request): { pais: string; estado: string; cidade: string } {
  const h = req.headers;
  const dec = (v: string | null) => {
    try {
      return decodeURIComponent(v ?? "");
    } catch {
      return "";
    }
  };
  const pais = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  return {
    pais: /^[A-Z]{2}$/.test(pais) ? pais : "",
    estado: dec(h.get("x-vercel-ip-country-region")).slice(0, 8),
    cidade: dec(h.get("x-vercel-ip-city")).slice(0, 96),
  };
}

export function uaDe(req: NextRequest | Request): string {
  return (req.headers.get("user-agent") ?? "").slice(0, 400);
}

export const COOKIE_VISITANTE = "inez_vid";

export function visitanteDe(req: NextRequest, ip: string, ua: string): string {
  const vid = req.cookies.get(COOKIE_VISITANTE)?.value ?? "";
  if (/^[a-f0-9]{16}$/.test(vid)) return vid;
  return visitanteSemCookie(ip, ua, new Date().toISOString().slice(0, 10));
}

/** Limite de repetição: mais de 30 avisos em 2 minutos do mesmo IP e aparelho. Por instância do servidor. */
const janelas = new Map<string, number[]>();
export function repeticao(ip: string, ua: string): boolean {
  if (!ip) return false;
  const chave = `${ip}|${ua}`;
  const agora = Date.now();
  const lista = (janelas.get(chave) ?? []).filter((t) => agora - t < 120_000);
  lista.push(agora);
  janelas.set(chave, lista);
  if (janelas.size > 5000) janelas.clear();
  return lista.length > 30;
}
