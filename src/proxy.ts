import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { REMEMBER_COOKIE, applyRemember } from "@/lib/supabase/cookies";

/**
 * Roda antes do painel: renova a sessão do Supabase e manda para o login quem não estiver conectado.
 * A página do fã, os avisos dela (/api/f) e as páginas públicas não passam por aqui.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const remember = request.cookies.get(REMEMBER_COOKIE)?.value;

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, applyRemember(options, remember));
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/bem-vindo", "/relatorio", "/painel/:path*", "/api/painel/:path*", "/api/meta/conectar", "/api/meta/retorno"],
};
