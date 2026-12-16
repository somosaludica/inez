import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { criarToken } from "@/lib/token";
import { COOKIE_VISITANTE } from "@/lib/rede";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * A página do fã chama ao abrir: recebe a prova (token) e garante os cookies do visitante e do Meta.
 * Equipe logada (dono ou gestor) recebe prova "equipe": os acessos dela não contam nem vão ao Meta,
 * a não ser que esteja em "testar como fã".
 */
export async function GET(req: NextRequest) {
  let equipe = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) {
      const { data: eq } = await supabase.rpc("sou_equipe");
      if (eq) {
        const { data: perfil } = await supabase.from("perfis").select("testar_como_fa_ate").eq("id", data.claims.sub).maybeSingle();
        const testando = perfil?.testar_como_fa_ate && new Date(perfil.testar_como_fa_ate) > new Date();
        equipe = !testando;
      }
    }
  } catch {
    // Sem sessão ou sem Supabase: visitante comum.
  }

  const res = NextResponse.json({ t: criarToken(equipe), equipe });
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");

  const seguro = req.nextUrl.protocol === "https:";
  const ms = Date.now();
  if (!/^[a-f0-9]{16}$/.test(req.cookies.get(COOKIE_VISITANTE)?.value ?? "")) {
    res.cookies.set(COOKIE_VISITANTE, randomBytes(8).toString("hex"), { maxAge: 365 * 86400, path: "/", httpOnly: true, sameSite: "lax", secure: seguro });
  }
  if (!req.cookies.get("_fbp")) {
    res.cookies.set("_fbp", `fb.1.${ms}.${1000000000 + Math.floor(Math.random() * 1147483647)}`, { maxAge: 90 * 86400, path: "/", sameSite: "lax", secure: seguro });
  }
  const fbclid = (req.nextUrl.searchParams.get("fbclid") ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  const tem = req.cookies.get("_fbc")?.value ?? "";
  if (fbclid && !tem.endsWith(fbclid)) {
    res.cookies.set("_fbc", `fb.1.${ms}.${fbclid}`, { maxAge: 90 * 86400, path: "/", sameSite: "lax", secure: seguro });
  }
  return res;
}
