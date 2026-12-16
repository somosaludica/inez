import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { plataformasVisiveis } from "@/lib/plataformas";
import { cronAutorizado } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Detector: abre o endereço de cada plataforma dos links no ar e anota se respondeu. */
export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new NextResponse("não", { status: 401 });
  const admin = adminClient();
  const { data: links } = await admin.from("smart_links").select("id, plataformas").eq("no_ar", true).limit(300);
  let checados = 0;
  for (const l of links ?? []) {
    const falhas: string[] = [];
    let pior = 200;
    const t0 = Date.now();
    for (const p of plataformasVisiveis(l.plataformas)) {
      try {
        const r = await fetch(p.url, { method: "GET", redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; INEZ-detector/1.0)" }, signal: AbortSignal.timeout(10_000) });
        // 404 e 410 = música tirada do ar. Outros códigos (403, 429) são bloqueio de robô, não link quebrado.
        if (r.status === 404 || r.status === 410) {
          falhas.push(`${p.chave} ${r.status}`);
          pior = r.status;
        }
        await r.body?.cancel();
      } catch {
        // Falha de rede pontual não conta como link quebrado.
      }
    }
    await admin.from("checagens").insert({ link_id: l.id, ok: falhas.length === 0, http: pior, ms: Date.now() - t0, erro: falhas.join(", ") });
    checados++;
  }
  return NextResponse.json({ checados });
}
