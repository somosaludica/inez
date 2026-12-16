import "server-only";
import type { NextRequest } from "next/server";
import { after } from "next/server";
import { adminClient } from "./supabase/admin";
import { appDeOrigem, aparelho, hostDeReferencia, limparEid, limparOrigem, mascararIp, motivoPeloNavegador, origemFinal, sistema } from "./acesso";
import { conferirToken } from "./token";
import { geoDe, ipDe, repeticao, uaDe, visitanteDe } from "./rede";
import { enfileirar, enviar, fbcDe, montarEvento, type DadosUsuario } from "./meta";

export type Link = {
  id: string;
  artista_id: string;
  slug: string;
  titulo: string;
  subtitulo: string;
  mensagem?: string;
  capa_url: string | null;
  plataformas: unknown;
  pede_contato: boolean;
  no_ar: boolean;
};

export type Artista = {
  id: string;
  slug: string;
  nome: string;
  playlist_url: string | null;
  pixel_id: string | null;
  cor_painel: string;
  cor_destaque: string;
  filtro_ligado: boolean;
  ativo: boolean;
};

// "*" para a página não quebrar se uma migração nova (ex.: mensagem) ainda não tiver rodado.
export const CAMPOS_LINK = "*";
export const CAMPOS_ARTISTA = "id, slug, nome, playlist_url, pixel_id, cor_painel, cor_destaque, filtro_ligado, ativo";

/** Link no ar, com o artista. Usado pela página do fã e pelos avisos dela. */
export async function linkPorId(id: string): Promise<{ link: Link; artista: Artista } | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const admin = adminClient();
  const { data: link } = await admin.from("smart_links").select(CAMPOS_LINK).eq("id", id).eq("no_ar", true).maybeSingle();
  if (!link) return null;
  const { data: artista } = await admin.from("artistas").select(CAMPOS_ARTISTA).eq("id", link.artista_id).eq("ativo", true).maybeSingle();
  if (!artista) return null;
  return { link: link as Link, artista: artista as Artista };
}

export async function linkPorSlug(artistaSlug: string, linkSlug: string): Promise<{ link: Link; artista: Artista } | null> {
  const admin = adminClient();
  const { data: artista } = await admin.from("artistas").select(CAMPOS_ARTISTA).eq("slug", artistaSlug).eq("ativo", true).maybeSingle();
  if (!artista) return null;
  const { data: link } = await admin.from("smart_links").select(CAMPOS_LINK).eq("artista_id", artista.id).eq("slug", linkSlug).eq("no_ar", true).maybeSingle();
  if (!link) return null;
  return { link: link as Link, artista: artista as Artista };
}

/**
 * Decide se o aviso conta. Ordem do plugin: navegador declarado → prova da página → equipe → repetição.
 * Filtro desligado: tudo conta (menos a equipe), e o motivo fica anotado para comparar depois.
 */
export function classificar(req: NextRequest, token: string | null, filtroLigado: boolean): { status: "ok" | "barrado"; motivo: string } {
  const ua = uaDe(req);
  let motivo = motivoPeloNavegador(ua);
  if (!motivo) {
    const t = conferirToken(token);
    if (!t) motivo = "sem-token";
    else if (t.equipe) motivo = "equipe";
    else if (repeticao(ipDe(req), ua)) motivo = "repeticao";
  }
  if (motivo && motivo !== "equipe" && !filtroLigado) return { status: "ok", motivo };
  return motivo ? { status: "barrado", motivo } : { status: "ok", motivo: "" };
}

export type Aviso = {
  tipo: "visita" | "clique" | "contato" | "playlist";
  plataforma?: string;
  origem: string;
  pago: boolean;
  campanha: string;
  anuncio: string;
  referencia?: string;
  eid: string;
  status: "ok" | "barrado";
  motivo: string;
};

/** Grava o acesso. Devolve o id (ou null se o mesmo eid já foi gravado). */
export async function gravarAcesso(req: NextRequest, link: Link, a: Aviso): Promise<number | null> {
  const ua = uaDe(req);
  const ip = ipDe(req);
  const app = appDeOrigem(ua);
  const ref = hostDeReferencia(a.referencia ?? "", req.nextUrl.hostname);
  const geo = geoDe(req);
  const admin = adminClient();
  const { data } = await admin
    .from("acessos")
    .insert({
      link_id: link.id,
      artista_id: link.artista_id,
      tipo: a.tipo,
      plataforma: (a.plataforma ?? "").slice(0, 32),
      origem: origemFinal({ origem: limparOrigem(a.origem), pago: a.pago, campanha: a.campanha, anuncio: a.anuncio }, app, ref),
      pago: a.pago,
      campanha: a.campanha.slice(0, 100),
      anuncio: a.anuncio.slice(0, 100),
      app,
      aparelho: aparelho(ua),
      sistema: sistema(ua),
      referer: ref,
      visitante: visitanteDe(req, ip, ua),
      ip: ip || null,
      ip_mascarado: mascararIp(ip),
      pais: geo.pais,
      estado: geo.estado,
      cidade: geo.cidade,
      status: a.status,
      motivo: a.motivo,
      eid: limparEid(a.eid) || null,
    })
    .select("id")
    .maybeSingle();
  return (data?.id as number) ?? null;
}

/** Avisa o Meta pela API de Conversões, depois de responder ao fã. */
export function avisarMeta(req: NextRequest, artistaId: string, nome: string, eid: string, url: string, custom?: Record<string, unknown>, emailHash?: string) {
  const ua = uaDe(req);
  const ip = ipDe(req);
  const u: DadosUsuario = {
    ip,
    ua,
    fbp: req.cookies.get("_fbp")?.value,
    fbc: fbcDe(req.cookies.get("_fbc")?.value, url),
    visitante: req.cookies.get("inez_vid")?.value,
    emailHash,
  };
  const evento = montarEvento(nome, limparEid(eid), url, u, custom);
  after(async () => {
    const admin = adminClient();
    const id = await enfileirar(admin, artistaId, evento);
    if (id) await enviar(admin, id);
  });
}

/** Rótulos de origem que a página manda junto em todo aviso. */
export function contextoDoAviso(p: URLSearchParams | FormData) {
  const g = (k: string) => String(p.get(k) ?? "");
  return { origem: g("src"), pago: g("pd") === "1", campanha: g("cp"), anuncio: g("ad"), token: g("t"), eid: g("eid") };
}

/** Endereço público do link (para o evento do Meta). Usa o enviado pela página se for do próprio site. */
export function urlDaPagina(req: NextRequest, enviada: string, artistaSlug: string, linkSlug: string): string {
  try {
    const u = new URL(enviada);
    if (u.host === req.nextUrl.host) return u.toString();
  } catch {}
  return `${req.nextUrl.origin}/${artistaSlug}/${linkSlug}`;
}
