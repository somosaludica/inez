import { NextResponse } from "next/server";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { graph, tokensDoUsuario } from "@/lib/graph";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Teste (só o dono): o Meta devolve o total de eventos do pixel do artista? E de quanto tempo atrás?
 * Lê /{pixel}/stats (agregado por evento, por hora) em janelas de 1 dia em vários pontos do passado.
 * Não mostra nenhum token; devolve só contagens e erros do Meta.
 */
export async function GET() {
  const s = await sessaoComArtista();
  if (!PODE.equipe(s.papel)) return NextResponse.json({ erro: "só o dono" }, { status: 403 });
  const pixel = s.atual.pixel_id;
  if (!pixel) return NextResponse.json({ erro: "artista sem pixel" });
  const tokens = await tokensDoUsuario(adminClient(), s.uid, s.atual.conta_id);
  const agora = Math.floor(Date.now() / 1000);
  const pontos = [1, 7, 30, 90, 180, 365, 730];
  const resultado: Record<string, unknown>[] = [];
  for (const t of tokens) {
    const tipo = t.usuario_externo.startsWith("manual:") ? "acesso colado (anúncios)" : "login";
    const porPonto: Record<string, unknown> = {};
    for (const d of pontos) {
      const fim = agora - (d - 1) * 86400;
      const ini = fim - 86400;
      try {
        const r = await graph<{ data?: { start_time?: string; data?: { value: string; count: number }[] }[] }>(`${pixel}/stats`, t.token, {
          aggregation: "event",
          start_time: String(ini),
          end_time: String(fim),
        });
        const soma: Record<string, number> = {};
        for (const h of r.data ?? []) for (const e of h.data ?? []) soma[e.value] = (soma[e.value] ?? 0) + (Number(e.count) || 0);
        porPonto[`${d} dia(s) atrás`] = { horas: (r.data ?? []).length, eventos: soma };
      } catch (e) {
        porPonto[`${d} dia(s) atrás`] = { erro: e instanceof Error ? e.message : "erro" };
      }
    }
    resultado.push({ acesso: tipo, resultado: porPonto });
  }
  return NextResponse.json({ pixel, artista: s.atual.nome, testes: resultado });
}
