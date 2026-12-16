"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { playlistValida } from "@/lib/plataformas";
import { GRAPH, montarEvento, testeValido } from "@/lib/meta";

type Retorno = { ok: boolean; msg: string };

async function operadorConfirmado() {
  const s = await sessaoComArtista();
  if (!PODE.operar(s.papel)) throw new Error("Só a equipe da Lúdica muda isso.");
  const { data: pode } = await s.supabase.rpc("pode_operar_artista", { a: s.atual.id });
  if (!pode) throw new Error("Sem permissão para este artista.");
  return s;
}

const cor = (v: FormDataEntryValue | null, padrao: string) => (/^#[0-9a-fA-F]{6}$/.test(String(v ?? "")) ? String(v) : padrao);

export async function salvarArtista(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const s = await operadorConfirmado();
    const playlist = String(form.get("playlist_url") ?? "").trim();
    if (playlist && !playlistValida(playlist)) return { ok: false, msg: "A playlist precisa ser um link https de uma plataforma de música." };
    const imagem = String(form.get("imagem_url") ?? "").trim();
    if (imagem && !/^https:\/\/\S+$/.test(imagem)) return { ok: false, msg: "A foto precisa ser um endereço https." };
    const pronome = ["ela", "ele", "elu"].includes(String(form.get("pronome"))) ? String(form.get("pronome")) : "ela";
    const nome = String(form.get("nome") ?? "").trim().slice(0, 80);
    if (!nome) return { ok: false, msg: "O artista precisa de um nome." };
    const { error } = await s.supabase
      .from("artistas")
      .update({
        nome,
        chamar_como: String(form.get("chamar_como") ?? "").trim().slice(0, 40),
        pronome,
        imagem_url: imagem || null,
        playlist_url: playlist || null,
        cor_painel: cor(form.get("cor_painel"), s.atual.cor_painel),
        cor_destaque: cor(form.get("cor_destaque"), s.atual.cor_destaque),
      })
      .eq("id", s.atual.id);
    if (error) return { ok: false, msg: error.message };
    revalidatePath("/painel", "layout");
    return { ok: true, msg: "Salvo." };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

export async function salvarMeta(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const s = await operadorConfirmado();
    const pixel = String(form.get("pixel_id") ?? "").replace(/\D/g, "");
    if (pixel && !/^\d{6,20}$/.test(pixel)) return { ok: false, msg: "O ID do pixel tem só números (de 6 a 20)." };
    const { error } = await s.supabase.from("artistas").update({ pixel_id: pixel || null }).eq("id", s.atual.id);
    if (error) return { ok: false, msg: error.message };

    // Token da API de Conversões: só o servidor guarda e lê (tabela sem acesso pelo painel).
    const token = String(form.get("capi_token") ?? "").trim();
    const teste = String(form.get("capi_codigo_teste") ?? "").trim().replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
    const apagar = form.get("apagar_token") === "1";
    const admin = adminClient();
    if (apagar) {
      await admin.from("artistas_segredos").upsert({ artista_id: s.atual.id, capi_token: null, capi_codigo_teste: teste || null, atualizado_em: new Date().toISOString() });
    } else if (token) {
      if (!/^[A-Za-z0-9_-]{40,600}$/.test(token)) return { ok: false, msg: "Esse token não parece o da API de Conversões. Copie de novo no Gerenciador de Eventos." };
      await admin.from("artistas_segredos").upsert({ artista_id: s.atual.id, capi_token: token, capi_codigo_teste: teste || null, atualizado_em: new Date().toISOString() });
    } else {
      await admin.from("artistas_segredos").upsert({ artista_id: s.atual.id, capi_codigo_teste: teste || null, atualizado_em: new Date().toISOString() });
    }
    revalidatePath("/painel/ajustes");
    return { ok: true, msg: teste ? "Salvo. O código de teste vale por 2 horas; depois disso os eventos voltam a contar para as campanhas." : "Salvo. O token fica guardado só no servidor; ninguém do painel consegue ler." };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

/** Manda um evento de teste para o Meta e mostra o que ele respondeu. */
export async function testarMeta(_: Retorno | null): Promise<Retorno> {
  try {
    const s = await operadorConfirmado();
    const admin = adminClient();
    const { data: seg } = await admin.from("artistas_segredos").select("capi_token, capi_codigo_teste, atualizado_em").eq("artista_id", s.atual.id).maybeSingle();
    if (!s.atual.pixel_id || !seg?.capi_token) return { ok: false, msg: "Falta o ID do pixel ou o token." };
    // Teste com os mesmos dados que um fã de verdade manda: IP e navegador de quem clicou, cookie do Meta e identificador.
    const h = await headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
    const ua = h.get("user-agent") ?? "Mozilla/5.0";
    const evento = montarEvento("PageView", `teste.${Date.now()}`, `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://inez.somosaludica.com"}/${s.atual.slug}`, {
      ip,
      ua,
      fbp: `fb.1.${Date.now()}.${Math.floor(Math.random() * 1e10)}`,
      visitante: `teste-${s.uid}`,
    });
    const corpo = new URLSearchParams({ data: JSON.stringify([evento]), access_token: seg.capi_token });
    const emTeste = testeValido(seg);
    if (emTeste) corpo.set("test_event_code", seg.capi_codigo_teste!);
    const r = await fetch(`https://graph.facebook.com/${GRAPH}/${s.atual.pixel_id}/events`, { method: "POST", body: corpo, signal: AbortSignal.timeout(10_000) });
    const j = (await r.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string; error_user_title?: string; error_user_msg?: string; code?: number; error_subcode?: number } };
    if (!r.ok) {
      const e = j.error ?? {};
      const detalhe = [e.error_user_title, e.error_user_msg].filter(Boolean).join(": ");
      return { ok: false, msg: `O Meta recusou: ${detalhe || e.message || r.status}${e.code ? ` (código ${e.code}${e.error_subcode ? `/${e.error_subcode}` : ""})` : ""}` };
    }
    return {
      ok: true,
      msg: emTeste
        ? `Conexão ok: o Meta recebeu ${j.events_received ?? 0} evento. Ele aparece em Eventos de teste no Gerenciador de Eventos.`
        : `Conexão ok: o Meta recebeu ${j.events_received ?? 0} evento. Sem código de teste válido, ele entra nos números reais do pixel.`,
    };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

export async function mudarFiltro(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const s = await operadorConfirmado();
    const ligar = form.get("ligar") === "1";
    const { error } = await s.supabase.rpc("mudar_filtro", { a: s.atual.id, ligar });
    if (error) return { ok: false, msg: error.message };
    revalidatePath("/painel", "layout");
    return { ok: true, msg: ligar ? "Filtro ligado: só gente de verdade conta." : "Filtro desligado: tudo conta, e o motivo fica anotado para comparar." };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}
