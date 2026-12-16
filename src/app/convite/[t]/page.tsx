import { adminClient } from "@/lib/supabase/admin";
import { conferirConvite } from "@/lib/convite";
import { FormularioConvite } from "./Formulario";
import "../../painel.css";

export const metadata = { title: "Criar senha", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Página do convite: a pessoa cria a própria senha e entra. Fica fora da área logada. */
export default async function Convite({ params }: { params: Promise<{ t: string }> }) {
  const { t } = await params;
  const token = decodeURIComponent(t);
  const c = conferirConvite(token);
  let email = "";
  let usado = false;
  let nome = "";
  if (c) {
    const admin = adminClient();
    const { data } = await admin.auth.admin.getUserById(c.uid);
    email = data.user?.email ?? "";
    usado = Number(data.user?.app_metadata?.convite_usado_em ?? 0) >= c.emitido;
    const { data: m } = await admin.from("membros").select("papel, artistas(nome)").eq("user_id", c.uid).limit(1).maybeSingle();
    const art = (m?.artistas as unknown as { nome?: string } | null)?.nome;
    nome = art ?? "";
  }

  return (
    <div className="inez">
      <main className="entrada">
        <div className="entrada__caixa vidro">
          <p className="marca" style={{ margin: 0 }}>
            <span className="marca__ponto" aria-hidden="true" />
            <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
          </p>
          {!c || !email ? (
            <>
              <h1>Este convite não vale mais.</h1>
              <p className="rotulo">Ele expira em 7 dias. Peça um novo à Lúdica, ou entre com seu e-mail e senha se já criou uma.</p>
              <a href="/entrar" className="pilula pilula--cheia">
                ir para a entrada
              </a>
            </>
          ) : usado ? (
            <>
              <h1>Você já criou sua senha.</h1>
              <p className="rotulo">Entre com {email} e a senha que você criou. Esqueceu? Na entrada, peça um link de acesso por e-mail.</p>
              <a href="/entrar" className="pilula pilula--cheia">
                ir para a entrada
              </a>
            </>
          ) : (
            <>
              <div>
                <h1>Boas-vindas à INEZ{nome ? `, ${nome}` : ""}.</h1>
                <p className="rotulo" style={{ marginTop: 6 }}>
                  Crie sua senha para entrar. Depois é só usar seu e-mail e essa senha, em qualquer aparelho.
                </p>
              </div>
              <FormularioConvite token={token} email={email} />
            </>
          )}
          <p className="rotulo" style={{ fontSize: 12 }}>
            <a href="/privacidade">Política de privacidade</a> · INEZ powered by Lúdica
          </p>
        </div>
      </main>
    </div>
  );
}
