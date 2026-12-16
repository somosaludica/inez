import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GRAPH } from "./meta";
import { SITE } from "./site";

/**
 * Conexão com o Meta (app INEZ): login do Facebook, leitura de anúncios (ads_read) e do Instagram.
 * Só leitura: a INEZ nunca cria, muda ou pausa campanhas.
 */
// Fase 1: só leitura. Com META_CONFIG_ID, quem manda nas permissões é a configuração "INEZ leitura" no Meta.
export const ESCOPOS = ["ads_read", "business_management", "instagram_basic", "instagram_manage_insights", "pages_show_list", "pages_read_engagement"];
export const RETORNO = `${SITE}/api/meta/retorno`;

export function metaConfigurado(): boolean {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

/* ---------- state assinado (protege o retorno do login) ---------- */
function assinar(dados: string): string {
  return createHmac("sha256", process.env.INEZ_SEGREDO ?? "").update(dados).digest("base64url").slice(0, 32);
}
export function criarState(uid: string, artista: string): { state: string; nonce: string } {
  const nonce = randomBytes(12).toString("base64url");
  const corpo = Buffer.from(JSON.stringify({ u: uid, a: artista, t: Date.now(), n: nonce })).toString("base64url");
  return { state: `${corpo}.${assinar(corpo)}`, nonce };
}
export function lerState(state: string, nonce: string | undefined): { u: string; a: string } | null {
  const [corpo, sig] = String(state ?? "").split(".");
  if (!corpo || !sig) return null;
  const a = Buffer.from(assinar(corpo));
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, "base64url").toString());
    if (!nonce || d.n !== nonce || Date.now() - d.t > 15 * 60_000) return null;
    return { u: d.u, a: d.a };
  } catch {
    return null;
  }
}

export function urlDoLogin(state: string): string {
  const q = new URLSearchParams({ client_id: process.env.META_APP_ID!, redirect_uri: RETORNO, state, response_type: "code" });
  if (process.env.META_CONFIG_ID) q.set("config_id", process.env.META_CONFIG_ID);
  else q.set("scope", ESCOPOS.join(","));
  return `https://www.facebook.com/${GRAPH}/dialog/oauth?${q}`;
}

/** appsecret_proof: o Meta exige em apps com essa proteção ligada; não atrapalha quando desligada. */
function prova(token: string): string {
  return createHmac("sha256", process.env.META_APP_SECRET ?? "").update(token).digest("hex");
}

export class ErroMeta extends Error {
  constructor(
    msg: string,
    public codigo?: number,
    public expirado = false,
  ) {
    super(msg);
  }
}

export async function graph<T = Record<string, unknown>>(caminho: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = caminho.startsWith("https://") ? new URL(caminho) : new URL(`https://graph.facebook.com/${GRAPH}/${caminho.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (!url.searchParams.has("access_token")) url.searchParams.set("access_token", token);
  url.searchParams.set("appsecret_proof", prova(token));
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number } };
  if (!r.ok || j.error) {
    const e = j.error ?? {};
    throw new ErroMeta(e.message ?? `HTTP ${r.status}`, e.code, e.code === 190 || e.code === 102);
  }
  return j as T;
}

/** Lê todas as páginas de uma lista do Graph (limite de segurança). */
export async function todas<T>(caminho: string, token: string, params: Record<string, string> = {}, max = 20): Promise<T[]> {
  const out: T[] = [];
  let r = await graph<{ data?: T[]; paging?: { next?: string } }>(caminho, token, params);
  out.push(...(r.data ?? []));
  for (let i = 1; r.paging?.next && i < max; i++) {
    r = await graph<{ data?: T[]; paging?: { next?: string } }>(r.paging.next, token);
    out.push(...(r.data ?? []));
  }
  return out;
}

/** Troca o código do login por um token de longa duração (60 dias). */
export async function trocarCodigo(code: string): Promise<{ token: string; expira: Date | null }> {
  const base = { client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET! };
  const q1 = new URLSearchParams({ ...base, redirect_uri: RETORNO, code });
  const r1 = await fetch(`https://graph.facebook.com/${GRAPH}/oauth/access_token?${q1}`, { signal: AbortSignal.timeout(15_000) });
  const j1 = (await r1.json()) as { access_token?: string; error?: { message?: string } };
  if (!j1.access_token) throw new ErroMeta(j1.error?.message ?? "o Meta não devolveu o acesso");
  const q2 = new URLSearchParams({ ...base, grant_type: "fb_exchange_token", fb_exchange_token: j1.access_token });
  const r2 = await fetch(`https://graph.facebook.com/${GRAPH}/oauth/access_token?${q2}`, { signal: AbortSignal.timeout(15_000) });
  const j2 = (await r2.json()) as { access_token?: string; expires_in?: number };
  const token = j2.access_token ?? j1.access_token;
  return { token, expira: j2.expires_in ? new Date(Date.now() + j2.expires_in * 1000) : null };
}

/** Token mais recente de quem está logado (ou de alguém da conta, para o cron). */
export async function tokenDoUsuario(admin: SupabaseClient, uid: string) {
  const { data } = await admin
    .from("tokens_externos")
    .select("id, token, expira_em, usuario_externo, criado_em")
    .eq("criado_por", uid)
    .eq("rede", "meta_ads")
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export type ContaAnuncio = { id: string; account_id: string; name: string; account_status: number; currency: string };
export type PaginaIg = { id: string; name: string; instagram_business_account?: { id: string; username?: string; followers_count?: number; profile_picture_url?: string } };

/**
 * Contas que o acesso enxerga. No Unified login o acesso é de um usuário de sistema do portfólio do cliente,
 * então as contas vêm de "assigned_*"; os caminhos antigos (login do Facebook com página) ficam como reserva.
 */
export async function listarContas(token: string) {
  const tentar = async <T>(caminhos: [string, Record<string, string>][]): Promise<T[]> => {
    for (const [c, p] of caminhos) {
      const r = await todas<T>(c, token, p).catch(() => null);
      if (r && r.length) return r;
    }
    return [];
  };
  const camposAd = { fields: "id,account_id,name,account_status,currency", limit: "100" };
  const camposIg = { fields: "id,username,followers_count,profile_picture_url", limit: "100" };
  const [anuncios, igDireto, paginas] = await Promise.all([
    tentar<ContaAnuncio>([["me/assigned_ad_accounts", camposAd], ["me/adaccounts", camposAd]]),
    tentar<{ id: string; username?: string; followers_count?: number }>([["me/assigned_instagram_accounts", camposIg], ["me/instagram_accounts", camposIg]]),
    todas<PaginaIg>("me/accounts", token, { fields: "id,name,instagram_business_account{id,username,followers_count,profile_picture_url}", limit: "100" }).catch(() => [] as PaginaIg[]),
  ]);
  const instagram = igDireto.length
    ? igDireto.map((i) => ({ pagina: "", ...i }))
    : paginas.filter((p) => p.instagram_business_account).map((p) => ({ pagina: p.name, ...p.instagram_business_account! }));
  return { anuncios, instagram };
}
