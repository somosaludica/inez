import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sincronizar } from "@/lib/sincronizar";
import { cronAutorizado } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new NextResponse("não", { status: 401 });
  const r = await sincronizar(adminClient(), { prazo: Date.now() + 230_000 });
  return NextResponse.json({ lidas: r.length, falhas: r.filter((x) => !x.ok).length });
}
