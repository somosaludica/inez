import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { avisarMeta, classificar, contextoDoAviso, gravarAcesso, linkPorId, urlDaPagina } from "@/lib/registro";
import { limparEid } from "@/lib/acesso";
import { ipDe, uaDe, visitanteDe } from "@/lib/rede";

export const dynamic = "force-dynamic";

/**
 * Visita. A página avisa duas vezes:
 * - ao abrir (h=0): fica "barrado: sem-sinal", à espera;
 * - quando a pessoa age (toque, rolagem) ou fica uns segundos com a página visível (h=1):
 *   vira visita de verdade e o Meta é avisado.
 * Filtro desligado: conta e avisa o Meta já na abertura.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const responder = (ok: boolean) => NextResponse.json({ ok }, { headers: { "Cache-Control": "no-store" } });
  if (!form) return responder(false);

  const achado = await linkPorId(String(form.get("link") ?? ""));
  if (!achado) return responder(false);
  const { link, artista } = achado;

  const ctx = contextoDoAviso(form);
  const eid = limparEid(ctx.eid);
  const humano = form.get("h") === "1";
  const { status, motivo } = classificar(req, ctx.token, artista.filtro_ligado);
  const admin = adminClient();
  const aviso = { tipo: "visita" as const, origem: ctx.origem, pago: ctx.pago, campanha: ctx.campanha, anuncio: ctx.anuncio, referencia: String(form.get("ref") ?? ""), eid };
  const url = urlDaPagina(req, String(form.get("url") ?? ""), artista.slug, link.slug);

  const pendente = eid
    ? (await admin.from("acessos").select("id, motivo").eq("eid", eid).eq("tipo", "visita").maybeSingle()).data
    : null;

  // Mesma pessoa recarregando a página: conta uma visita a cada 30 minutos por origem.
  const recente = async () => {
    const desde = new Date(Date.now() - 30 * 60_000).toISOString();
    const { count } = await admin
      .from("acessos")
      .select("id", { count: "exact", head: true })
      .eq("link_id", link.id)
      .eq("tipo", "visita")
      .eq("status", "ok")
      .eq("visitante", visitanteDe(req, ipDe(req), uaDe(req)))
      .gte("criado_em", desde);
    return (count ?? 0) > 0;
  };

  if (status !== "ok") {
    if (!pendente) await gravarAcesso(req, link, { ...aviso, status, motivo });
    return responder(false);
  }

  if (!humano) {
    if (!pendente && !(await recente())) {
      if (!artista.filtro_ligado) {
        await gravarAcesso(req, link, { ...aviso, status: "ok", motivo: motivo || "sem-sinal" });
        avisarMeta(req, artista.id, "PageView", eid, url);
      } else {
        await gravarAcesso(req, link, { ...aviso, status: "barrado", motivo: "sem-sinal" });
      }
    }
    return responder(true);
  }

  if (pendente) {
    if (pendente.motivo === "sem-sinal") await admin.from("acessos").update({ status: "ok", motivo: "" }).eq("id", pendente.id);
  } else if (!(await recente())) {
    await gravarAcesso(req, link, { ...aviso, status: "ok", motivo });
  }
  // PageView pelo servidor, com o mesmo ID do navegador para o Meta não contar duas vezes.
  avisarMeta(req, artista.id, "PageView", eid, url);
  return responder(true);
}
