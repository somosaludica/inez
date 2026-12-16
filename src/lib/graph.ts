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
/** Endereço de retorno do login: volta para o mesmo endereço em que a pessoa está (oficial ou o provisório da Vercel). */
const HOSTS_RETORNO = ["inez.somosaludica.com", "inez-six.vercel.app"];
export function retornoDe(host: string | null | undefined): string {
  const h = String(host ?? "").toLowerCase();
  return HOSTS_RETORNO.includes(h) ? `https://${h}/api/meta/retorno` : RETORNO;
}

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

/** Configuração de login só de anúncios ("INEZ anuncios" no app do Meta). O ID não é segredo: vai na URL do login. */
export const CONFIG_ANUNCIOS = process.env.META_CONFIG_ADS_ID ?? "1488786949300281";

/** tipo "anuncios": login só da conta de anúncios (ads_read). Sem tipo: login do Instagram ("INEZ leitura"). */
export function urlDoLogin(state: string, tipo?: string, retorno = RETORNO): string {
  const q = new URLSearchParams({ client_id: process.env.META_APP_ID!, redirect_uri: retorno, state, response_type: "code" });
  if (tipo === "anuncios" && CONFIG_ANUNCIOS) q.set("config_id", CONFIG_ANUNCIOS);
  else if (process.env.META_CONFIG_ID) q.set("config_id", process.env.META_CONFIG_ID);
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
export async function trocarCodigo(code: string, retorno = RETORNO): Promise<{ token: string; expira: Date | null }> {
  const base = { client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET! };
  const q1 = new URLSearchParams({ ...base, redirect_uri: retorno, code });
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

/** Marca de acesso colado à mão (token de usuário de sistema do portfólio da Lúdica). */
export const MANUAL = "manual:";

/** Acessos que valem para quem está logado: os dos logins dele e o acesso colado à mão da conta (vale para a equipe toda). */
export async function tokensDoUsuario(admin: SupabaseClient, uid: string, contaId?: string) {
  const campos = "id, token, expira_em, usuario_externo, criado_em";
  const { data: meus } = await admin.from("tokens_externos").select(campos).eq("criado_por", uid).eq("rede", "meta_ads").not("usuario_externo", "like", `${MANUAL}%`).order("criado_em", { ascending: false }).limit(4);
  const { data: manuais } = contaId
    ? await admin.from("tokens_externos").select(campos).eq("conta_id", contaId).eq("rede", "meta_ads").like("usuario_externo", `${MANUAL}%`).order("criado_em", { ascending: false }).limit(1)
    : { data: [] };
  return [...(manuais ?? []), ...(meus ?? [])];
}

/** Confere um acesso colado à mão: precisa ser válido, do app INEZ e ter leitura de anúncios. Devolve o nome para mostrar. */
export async function conferirTokenAnuncios(token: string): Promise<{ ok: true; nome: string } | { ok: false; msg: string }> {
  const appToken = `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}`;
  const r = await fetch(`https://graph.facebook.com/${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appToken)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const j = (await r.json().catch(() => ({}))) as { data?: { is_valid?: boolean; app_id?: string; type?: string; scopes?: string[]; granular_scopes?: { scope: string }[] }; error?: { message?: string } };
  if (j.error || !j.data) return { ok: false, msg: `O Meta não reconheceu esse token: ${j.error?.message ?? "sem resposta"}` };
  if (!j.data.is_valid) return { ok: false, msg: "O Meta diz que esse token não é válido (copiado pela metade ou revogado)." };
  if (String(j.data.app_id) !== String(process.env.META_APP_ID)) return { ok: false, msg: "Esse token é de outro app. Ao gerar, escolha o app INEZ." };
  const perms = new Set([...(j.data.scopes ?? []), ...(j.data.granular_scopes ?? []).map((g) => g.scope)]);
  if (!perms.has("ads_read") && !perms.has("ads_management")) return { ok: false, msg: `Esse token não tem leitura de anúncios (ads_read). Veio com: ${[...perms].join(", ") || "nenhuma permissão"}.` };
  const eu = await graph<{ id?: string; name?: string }>("me", token, { fields: "id,name" }).catch(() => ({}) as { id?: string; name?: string });
  return { ok: true, nome: `${eu.name ?? "usuário de sistema"} (${eu.id ?? "?"})` };
}

export type ContaAnuncio = { id: string; account_id: string; name: string; account_status: number; currency: string };
export type PaginaIg = { id: string; name: string; instagram_business_account?: { id: string; username?: string; followers_count?: number; profile_picture_url?: string } };

/**
 * Contas que o acesso enxerga.
 * 1º caminho: as contas que a pessoa autorizou no login, lidas do próprio acesso (debug_token → granular_scopes).
 *    Funciona com o acesso de usuário de sistema do Unified login sem pedir business_management.
 * 2º caminho (reserva): assigned_* e os caminhos antigos do login do Facebook com página.
 * Erros do Meta voltam em "avisos" para a tela mostrar.
 */
export async function listarContas(token: string) {
  const avisos: string[] = [];
  const camposAd = "id,account_id,name,account_status,currency";
  const camposIg = "id,username,followers_count,profile_picture_url";

  let idsAd: string[] = [];
  let idsIg: string[] = [];
  let resumo = "";
  try {
    const appToken = `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}`;
    const r = await fetch(`https://graph.facebook.com/${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appToken)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const j = (await r.json()) as { data?: { is_valid?: boolean; type?: string; scopes?: string[]; granular_scopes?: { scope: string; target_ids?: string[] }[] }; error?: { message?: string } };
    if (j.error) avisos.push(`debug_token: ${j.error.message}`);
    // Acesso que o Meta já invalidou (login refeito, app removido): não adianta perguntar mais nada com ele.
    if (j.data && j.data.is_valid === false) return { anuncios: [], instagram: [], avisos: [] as string[], invalido: true };
    for (const g of j.data?.granular_scopes ?? []) {
      if (g.scope === "ads_read" || g.scope === "ads_management") idsAd.push(...(g.target_ids ?? []));
      if (g.scope === "instagram_basic" || g.scope === "instagram_manage_insights") idsIg.push(...(g.target_ids ?? []));
    }
    // Diagnóstico (sem segredo): tipo do acesso, permissões e quantos ativos cada uma cobre.
    if (j.data) {
      const gran = (j.data.granular_scopes ?? []).map((g) => `${g.scope}=${g.target_ids ? g.target_ids.length : "todos"}`).join(", ");
      resumo = `acesso ${j.data.type ?? "?"} · permissões: ${(j.data.scopes ?? []).join(", ") || "nenhuma"} · ativos: ${gran || "nenhum"}`;
    }
  } catch (e) {
    avisos.push(`debug_token: ${e instanceof Error ? e.message : "erro"}`);
  }
  idsAd = [...new Set(idsAd)];
  idsIg = [...new Set(idsIg)];

  const anuncios: ContaAnuncio[] = [];
  for (const id of idsAd) {
    const act = id.startsWith("act_") ? id : `act_${id}`;
    try {
      anuncios.push(await graph<ContaAnuncio>(act, token, { fields: camposAd }));
    } catch (e) {
      avisos.push(`conta ${act}: ${e instanceof Error ? e.message : "erro"}`);
    }
  }
  const instagram: { id: string; username?: string; followers_count?: number; pagina: string }[] = [];
  for (const id of idsIg) {
    try {
      instagram.push({ pagina: "", ...(await graph<{ id: string; username?: string; followers_count?: number }>(id, token, { fields: camposIg })) });
    } catch (e) {
      avisos.push(`instagram ${id}: ${e instanceof Error ? e.message : "erro"}`);
    }
  }

  // Reserva: caminhos de listagem.
  const tentar = async <T>(caminhos: [string, string][]): Promise<T[]> => {
    for (const [c, f] of caminhos) {
      try {
        const r = await todas<T>(c, token, { fields: f, limit: "100" });
        if (r.length) return r;
      } catch (e) {
        avisos.push(`${c}: ${e instanceof Error ? e.message : "erro"}`);
      }
    }
    return [];
  };
  if (!anuncios.length) {
    // Acesso de usuário de sistema: "me" nem sempre aceita as listas; tenta pelo id dele e pelo portfólio do cliente.
    const eu = await graph<{ id?: string; client_business_id?: string }>("me", token, { fields: "id,client_business_id" }).catch(() => ({}) as { id?: string; client_business_id?: string });
    const caminhos: [string, string][] = [];
    if (eu.id) caminhos.push([`${eu.id}/assigned_ad_accounts`, camposAd]);
    if (eu.client_business_id) caminhos.push([`${eu.client_business_id}/owned_ad_accounts`, camposAd], [`${eu.client_business_id}/client_ad_accounts`, camposAd]);
    caminhos.push(["me/assigned_ad_accounts", camposAd], ["me/adaccounts", camposAd]);
    anuncios.push(...(await tentar<ContaAnuncio>(caminhos)));
    if (!anuncios.length && resumo) avisos.unshift(resumo);
  }
  if (!instagram.length) {
    const ig = await tentar<{ id: string; username?: string; followers_count?: number }>([["me/assigned_instagram_accounts", camposIg], ["me/instagram_accounts", camposIg]]);
    instagram.push(...ig.map((i) => ({ pagina: "", ...i })));
  }
  if (!instagram.length) {
    const paginas = await todas<PaginaIg>("me/accounts", token, { fields: "id,name,instagram_business_account{id,username,followers_count,profile_picture_url}", limit: "100" }).catch(() => [] as PaginaIg[]);
    instagram.push(...paginas.filter((p) => p.instagram_business_account).map((p) => ({ pagina: p.name, ...p.instagram_business_account! })));
  }
  return { anuncios, instagram, avisos, invalido: false };
}

/** Confere uma conta de anúncios pelo número: só passa se este acesso consegue ler a conta. */
export async function lerContaAnuncio(token: string, numero: string): Promise<ContaAnuncio> {
  return graph<ContaAnuncio>(`act_${numero}`, token, { fields: "id,account_id,name,account_status,currency" });
}
