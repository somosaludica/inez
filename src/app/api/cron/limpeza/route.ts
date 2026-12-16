import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { cronAutorizado } from "@/lib/cron";

export const dynamic = "force-dynamic";

/** Privacidade: apaga IPs e conteúdo dos avisos ao Meta depois de 30 dias, checagens depois de 90. */
export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new NextResponse("não", { status: 401 });
  const { error } = await adminClient().rpc("limpar_dados_antigos");
  return NextResponse.json({ ok: !error, erro: error?.message });
}
