import { NextResponse } from "next/server";
import { sessaoComArtista } from "@/lib/sessao";
import { criarState, metaConfigurado, urlDoLogin } from "@/lib/graph";

export const dynamic = "force-dynamic";

/** Abre o login do Facebook para autorizar a INEZ a LER anúncios e Instagram. */
export async function GET() {
  const s = await sessaoComArtista();
  if (!metaConfigurado()) return NextResponse.redirect(new URL("/painel/contas?erro=app", process.env.NEXT_PUBLIC_SITE_URL ?? "https://inez.somosaludica.com"));
  const { state, nonce } = criarState(s.uid, s.atual.id);
  const res = NextResponse.redirect(urlDoLogin(state));
  res.cookies.set("inez-meta-nonce", nonce, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 900, path: "/api/meta" });
  return res;
}
