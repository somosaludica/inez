import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { enviar } from "@/lib/meta";
import { cronAutorizado } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tenta de novo os avisos ao Meta que falharam ou ficaram pendentes (até 5 tentativas, eventos de até 6 dias). */
export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new NextResponse("não", { status: 401 });
  const admin = adminClient();
  const limite = new Date(Date.now() - 6 * 86400_000).toISOString();
  const umMinuto = new Date(Date.now() - 60_000).toISOString();
  const { data } = await admin.from("meta_envios").select("id").in("estado", ["pendente", "erro"]).gte("criado_em", limite).lte("criado_em", umMinuto).order("id").limit(200);
  let ok = 0;
  for (const e of data ?? []) if ((await enviar(admin, e.id)).ok) ok++;
  await admin.from("meta_envios").update({ estado: "descartado", resposta: "passou de 6 dias" }).in("estado", ["pendente", "erro"]).lt("criado_em", limite);
  return NextResponse.json({ tentados: data?.length ?? 0, ok });
}
