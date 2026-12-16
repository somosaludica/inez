import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { avisarMeta, classificar, contextoDoAviso, gravarAcesso, linkPorId, urlDaPagina } from "@/lib/registro";
import { hashEmail } from "@/lib/meta";
import { geoDe, ipDe, uaDe, visitanteDe } from "@/lib/rede";
import { TEXTO_CONSENTIMENTO } from "@/lib/textos";

export const dynamic = "force-dynamic";

/**
 * Contato deixado pelo fã.
 * - A caixa de consentimento vem desmarcada; sem ela marcada o envio é recusado.
 * - Guarda o texto exato que a pessoa aceitou e quando.
 * - Avisa o Meta ("Lead") só no primeiro cadastro de cada e-mail, com o e-mail em hash.
 */
export async function POST(req: NextRequest) {
  const erro = (msg: string, code = 400) => NextResponse.json({ ok: false, msg }, { status: code });
  const form = await req.formData().catch(() => null);
  if (!form) return erro("não deu certo, tenta de novo?");
  if (String(form.get("website") ?? "") !== "") return NextResponse.json({ ok: true, novo: false }); // armadilha para robô

  const achado = await linkPorId(String(form.get("link") ?? ""));
  if (!achado) return erro("link não encontrado", 404);
  const { link, artista } = achado;

  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return erro("confere o e-mail?");
  if (form.get("consent") !== "1") return erro("marque a caixa para receber as novidades.");

  const ctx = contextoDoAviso(form);
  const { status, motivo } = classificar(req, ctx.token, artista.filtro_ligado);
  if (status !== "ok" && motivo !== "equipe") return erro("não deu certo, tenta de novo?");

  const admin = adminClient();
  const url = urlDaPagina(req, String(form.get("url") ?? ""), artista.slug, link.slug);
  const { data: existente } = await admin.from("fas").select("id").eq("artista_id", artista.id).ilike("email", email).maybeSingle();
  let novo = false;
  if (!existente) {
    const { error } = await admin.from("fas").insert({
      artista_id: artista.id,
      link_id: link.id,
      email,
      consentimento: `${TEXTO_CONSENTIMENTO} (política: ${req.nextUrl.origin}/privacidade)`,
      visitante: visitanteDe(req, ipDe(req), uaDe(req)),
      origem: ctx.origem || "direto",
      cidade: geoDe(req).cidade,
    });
    novo = !error;
  }

  await gravarAcesso(req, link, { tipo: "contato", origem: ctx.origem, pago: ctx.pago, campanha: ctx.campanha, anuncio: ctx.anuncio, eid: ctx.eid, status, motivo });
  if (novo && status === "ok") avisarMeta(req, artista.id, "Lead", ctx.eid, url, { content_name: link.titulo }, hashEmail(email));
  return NextResponse.json({ ok: true, novo });
}
