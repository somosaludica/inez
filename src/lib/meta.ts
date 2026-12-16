import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pixel do Meta (navegador) + API de Conversões (servidor).
 * Navegador e servidor mandam o mesmo event_id, e o Meta descarta a cópia.
 * Fila: todo evento é gravado em meta_envios antes de sair. O envio acontece depois da resposta ao fã
 * (nunca atrasa o redirecionamento) e o cron tenta de novo o que falhou.
 */
export const GRAPH = process.env.META_GRAPH_VERSION || "v26.0";

export type DadosUsuario = {
  ip: string;
  ua: string;
  fbp?: string;
  fbc?: string;
  visitante?: string;
  emailHash?: string;
};

export function sha256(v: string): string {
  return createHash("sha256").update(v).digest("hex");
}

export function hashEmail(email: string): string {
  return sha256(email.trim().toLowerCase());
}

/** _fbc a partir do cookie, ou montado do fbclid da URL (quem chegou de anúncio). */
export function fbcDe(cookie: string | undefined, url: string): string {
  if (cookie) return cookie;
  try {
    const fbclid = new URL(url).searchParams.get("fbclid");
    if (fbclid) return `fb.1.${Date.now()}.${fbclid.replace(/[^A-Za-z0-9_-]/g, "")}`;
  } catch {}
  return "";
}

export function montarEvento(nome: string, eventId: string, url: string, u: DadosUsuario, custom?: Record<string, unknown>) {
  const user_data: Record<string, unknown> = {
    client_ip_address: u.ip || undefined,
    client_user_agent: u.ua || undefined,
  };
  if (u.fbp) user_data.fbp = u.fbp;
  if (u.fbc) user_data.fbc = u.fbc;
  if (u.visitante) user_data.external_id = [sha256(u.visitante)];
  if (u.emailHash) user_data.em = [u.emailHash];
  const evento: Record<string, unknown> = {
    event_name: nome,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId || `${nome.toLowerCase()}.${randomUUID()}`,
    action_source: "website",
    event_source_url: url,
    user_data,
  };
  if (custom) evento.custom_data = custom;
  return evento;
}

type Admin = SupabaseClient;

/** Grava na fila. Devolve o id do envio, ou null se o artista não tem pixel e token. */
export async function enfileirar(admin: Admin, artistaId: string, evento: Record<string, unknown>): Promise<number | null> {
  const { data: art } = await admin.from("artistas").select("pixel_id").eq("id", artistaId).single();
  if (!art?.pixel_id) return null;
  const { data, error } = await admin
    .from("meta_envios")
    .insert({ artista_id: artistaId, evento: String(evento.event_name), event_id: String(evento.event_id), payload: evento })
    .select("id")
    .single();
  if (error || !data) return null;
  return data.id as number;
}

/** Envia um item da fila e grava o resultado. */
export async function enviar(admin: Admin, envioId: number): Promise<{ ok: boolean; msg: string }> {
  const { data: item } = await admin.from("meta_envios").select("id, artista_id, payload, tentativas, estado").eq("id", envioId).single();
  if (!item || item.estado === "enviado") return { ok: true, msg: "já enviado" };
  const { data: art } = await admin.from("artistas").select("pixel_id").eq("id", item.artista_id).single();
  const { data: seg } = await admin.from("artistas_segredos").select("*").eq("artista_id", item.artista_id).maybeSingle();
  if (!art?.pixel_id || !seg?.capi_token) {
    await admin.from("meta_envios").update({ estado: "descartado", resposta: "artista sem pixel ou token" }).eq("id", envioId);
    return { ok: false, msg: "artista sem pixel ou token" };
  }

  const corpo = new URLSearchParams({ data: JSON.stringify([item.payload]), access_token: seg.capi_token });
  if (testeValido(seg)) corpo.set("test_event_code", seg.capi_codigo_teste);

  let ok = false;
  let msg = "";
  try {
    const r = await fetch(`https://graph.facebook.com/${GRAPH}/${encodeURIComponent(art.pixel_id)}/events`, {
      method: "POST",
      body: corpo,
      signal: AbortSignal.timeout(8000),
    });
    const j = (await r.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string; error_user_msg?: string; code?: number; error_subcode?: number } };
    ok = r.ok;
    const e = j.error ?? {};
    msg = r.ok ? `recebido (${j.events_received ?? 0} evento)` : `${e.error_user_msg || e.message || `HTTP ${r.status}`}${e.code ? ` [${e.code}/${e.error_subcode ?? ""}]` : ""}`;
  } catch (e) {
    msg = e instanceof Error ? e.message : "falha de rede";
  }

  const tentativas = (item.tentativas ?? 0) + 1;
  await admin
    .from("meta_envios")
    .update({
      estado: ok ? "enviado" : tentativas >= 5 ? "descartado" : "erro",
      tentativas,
      resposta: msg.slice(0, 300),
      enviado_em: ok ? new Date().toISOString() : null,
    })
    .eq("id", envioId);
  return { ok, msg };
}

/** Quanto tempo o código de teste do pixel vale depois de salvo. */
export const TESTE_VALE_MS = 2 * 3600_000;

/** O código de teste vale 2 horas a partir do último salvar em Ajustes. Vencido, os eventos voltam a contar para as campanhas. */
export function testeValido(seg: { capi_codigo_teste?: string | null; atualizado_em?: string | null } | null | undefined): seg is { capi_codigo_teste: string; atualizado_em: string } {
  if (!seg?.capi_codigo_teste || !seg.atualizado_em) return false;
  return new Date(seg.atualizado_em).getTime() + TESTE_VALE_MS > Date.now();
}
