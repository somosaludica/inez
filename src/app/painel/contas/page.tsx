import { sessaoComArtista, PODE } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { listarContas, MANUAL, metaConfigurado, tokensDoUsuario } from "@/lib/graph";
import { dataHora } from "@/lib/formato";
import { Formulario } from "@/components/Formulario";
import { escolherConta, lerAgora, salvarTokenAnuncios } from "./acoes";

export const maxDuration = 300;

export const metadata = { title: "Contas" };

const ERROS: Record<string, string> = {
  app: "O app INEZ do Meta ainda não está configurado (faltam META_APP_ID e META_APP_SECRET na Vercel).",
  cancelado: "O login do Facebook foi cancelado.",
  state: "O login demorou demais ou veio de outra aba. Tente de novo.",
  artista: "Artista não encontrado.",
  salvar: "Não deu para guardar o acesso. Tente de novo.",
  meta: "O Meta recusou:",
};
const ESTADO: Record<string, string> = { conectada: "conectada", aguardando: "aguardando", expirada: "acesso expirado", erro: "com erro", desconectada: "desligada" };

export default async function Contas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; msg?: string }> }) {
  const s = await sessaoComArtista();
  const q = await searchParams;
  const { data: conexoes } = await s.supabase.from("conexoes").select("rede, externo_id, nome, estado, ultima_leitura, erro").eq("artista_id", s.atual.id);
  const de = (rede: string) => (conexoes ?? []).find((c) => c.rede === rede && c.externo_id);
  const admin = adminClient();
  const tokens = metaConfigurado() ? await tokensDoUsuario(admin, s.uid, s.atual.conta_id) : [];
  const manual = tokens.find((t) => t.usuario_externo.startsWith(MANUAL)) ?? null;
  const token = tokens.find((t) => !t.usuario_externo.startsWith(MANUAL)) ?? manual;
  // Junta o que cada acesso enxerga: o login do Instagram e o login dos anúncios são separados.
  const listas = await Promise.all(tokens.map((t) => listarContas(t.token).catch(() => null)));
  // Acesso que o Meta invalidou e que nenhuma conexão usa: sai da lista para a página não perder tempo com ele.
  for (const [i, l] of listas.entries()) {
    if (!l?.invalido) continue;
    const { count } = await admin.from("conexoes").select("id", { count: "exact", head: true }).eq("token_id", tokens[i].id);
    if (!count) await admin.from("tokens_externos").delete().eq("id", tokens[i].id);
  }
  const opcoes = token
    ? {
        anuncios: [...new Map(listas.flatMap((l) => l?.anuncios ?? []).map((c) => [c.id, c])).values()],
        instagram: [...new Map(listas.flatMap((l) => l?.instagram ?? []).map((c) => [c.id, c])).values()],
        avisos: listas.flatMap((l) => l?.avisos ?? []).filter((a) => a.startsWith("acesso ")),
      }
    : null;
  const expiraLogo = token?.expira_em && new Date(token.expira_em).getTime() - Date.now() < 10 * 86400_000;
  const anuncios = de("meta_ads");
  const ig = de("instagram");

  return (
    <>
      <h1 className="titulo-pagina">Contas de {s.atual.nome}</h1>
      <p className="sub-pagina">
        A INEZ só lê: números dos anúncios e do Instagram, como o Meta entrega. Nada é criado, mudado ou pausado nas campanhas.
      </p>
      {q.ok ? <p className="aviso aviso--ok" style={{ marginTop: 16 }} role="status">Facebook conectado. Agora escolha abaixo a conta de anúncios e o Instagram de {s.atual.nome}.</p> : null}
      {q.erro ? (
        <p className="aviso aviso--ruim" style={{ marginTop: 16 }} role="alert">
          {ERROS[q.erro] ?? "Algo deu errado."} {q.msg ?? ""}
        </p>
      ) : null}

      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Login do Meta
              <small>
                {token
                  ? `conectado como ${token.usuario_externo.replace(MANUAL, "")}${token.expira_em ? ` · renove até ${dataHora(token.expira_em)}` : ""}`
                  : "são dois logins: um para o Instagram do artista e outro para a conta de anúncios"}
              </small>
            </h2>
            {expiraLogo ? <span className="chip chip--quente">renove o acesso</span> : token ? <span className="chip chip--ok">ok</span> : null}
          </div>
          {metaConfigurado() ? (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a className={`pilula ${token ? "" : "pilula--cheia"}`} href="/api/meta/conectar">
                {token ? "reconectar Instagram" : "conectar Instagram"}
              </a>
              {PODE.operar(s.papel) ? (
                <a className="pilula" href="/api/meta/conectar?tipo=anuncios">
                  conectar anúncios
                </a>
              ) : null}
            </div>
          ) : (
            <p className="aviso">{ERROS.app}</p>
          )}
        </section>
      </div>

      {PODE.equipe(s.papel) && metaConfigurado() ? (
        <div className="linha">
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <div className="cabeca">
              <h2>
                Acesso de anúncios da Lúdica
                <small>
                  {manual
                    ? `guardado: ${manual.usuario_externo.replace(MANUAL, "")} · vale para as contas de anúncios do portfólio`
                    : "token de usuário de sistema do portfólio, gerado no Meta com o app INEZ e a permissão ads_read. Fica só no servidor e nunca aparece de volta."}
                </small>
              </h2>
              {manual ? <span className="chip chip--ok">ok</span> : null}
            </div>
            <Formulario acao={salvarTokenAnuncios} botao={manual ? "trocar acesso" : "guardar acesso"} classe="pilula">
              <label className="campo">
                <span>Token do Meta</span>
                <input name="token" type="password" autoComplete="off" spellCheck={false} placeholder="cole aqui o token gerado no Meta" />
              </label>
            </Formulario>
          </section>
        </div>
      ) : null}

      <div className="linha">
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Anúncios (Meta Ads)
              <small>gasto, alcance, cliques e conversões por anúncio, como o Meta atribui. Entram os anúncios otimizados para o pixel de {s.atual.nome}.</small>
            </h2>
            {anuncios ? <span className={`chip ${anuncios.estado === "conectada" ? "chip--ok" : "chip--ruim"}`}>{ESTADO[anuncios.estado]}</span> : null}
          </div>
          {anuncios ? (
            <p className="rotulo" style={{ marginBottom: 16 }}>
              {anuncios.nome || anuncios.externo_id} · última leitura {dataHora(anuncios.ultima_leitura)}
              {anuncios.erro ? ` · ${anuncios.erro}` : ""}
            </p>
          ) : null}
          {PODE.operar(s.papel) && opcoes ? (
            <Formulario acao={escolherConta} botao="salvar" classe="pilula">
              <input type="hidden" name="rede" value="meta_ads" />
              <label className="campo">
                <span>Conta de anúncios</span>
                <select name="conta" defaultValue={anuncios ? (opcoes.anuncios.find((c) => c.id === anuncios.externo_id) ? `${anuncios.externo_id}|${opcoes.anuncios.find((c) => c.id === anuncios.externo_id)!.name}` : `${anuncios.externo_id}|${anuncios.nome}`) : ""}>
                  <option value="">— nenhuma —</option>
                  {anuncios && !opcoes.anuncios.some((c) => c.id === anuncios.externo_id) ? (
                    <option value={`${anuncios.externo_id}|${anuncios.nome}`}>{anuncios.nome || anuncios.externo_id} (atual)</option>
                  ) : null}
                  {opcoes.anuncios.map((c) => (
                    <option key={c.id} value={`${c.id}|${c.name}`}>
                      {c.name} ({c.account_id})
                    </option>
                  ))}
                </select>
              </label>
              {!opcoes.anuncios.length ? (
                <label className="campo">
                  <span>ou o número da conta de anúncios (está no Gerenciador de Anúncios)</span>
                  <input name="numero" inputMode="numeric" placeholder="ex.: 1234567890123456" autoComplete="off" />
                </label>
              ) : null}
            </Formulario>
          ) : null}
          {PODE.operar(s.papel) && opcoes && !opcoes.anuncios.length ? (
            <p className="aviso aviso--ruim" style={{ marginTop: 12, fontSize: 13 }}>
              Nenhuma conta de anúncios veio no acesso. Guarde acima o acesso de anúncios da Lúdica e depois digite o número da conta de {s.atual.nome} e salve.
              {opcoes.avisos.length ? <span style={{ display: "block", marginTop: 6, opacity: 0.8 }}>Resposta do Meta: {opcoes.avisos.slice(0, 5).join(" · ")}</span> : null}
            </p>
          ) : null}
          {!PODE.operar(s.papel) ? (
            <p className="rotulo">A equipe da Lúdica liga a conta de anúncios.</p>
          ) : null}
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Instagram
              <small>seguidores, alcance dos posts e gênero e idade de quem segue. Precisa ser conta profissional (Business ou Creator).</small>
            </h2>
            {ig ? <span className={`chip ${ig.estado === "conectada" ? "chip--ok" : "chip--ruim"}`}>{ESTADO[ig.estado]}</span> : null}
          </div>
          {ig ? (
            <p className="rotulo" style={{ marginBottom: 16 }}>
              {ig.nome || ig.externo_id} · última leitura {dataHora(ig.ultima_leitura)}
              {ig.erro ? ` · ${ig.erro}` : ""}
            </p>
          ) : null}
          {opcoes ? (
            <Formulario acao={escolherConta} botao="salvar" classe="pilula">
              <input type="hidden" name="rede" value="instagram" />
              <label className="campo">
                <span>Conta do Instagram</span>
                <select name="conta" defaultValue={ig ? `${ig.externo_id}|${ig.nome}` : ""}>
                  <option value="">— nenhuma —</option>
                  {ig && !opcoes.instagram.some((c) => c.id === ig.externo_id) ? (
                    <option value={`${ig.externo_id}|${ig.nome}`}>{ig.nome || ig.externo_id} (atual)</option>
                  ) : null}
                  {opcoes.instagram.map((c) => (
                    <option key={c.id} value={`${c.id}|@${c.username ?? c.id}`}>
                      @{c.username ?? c.id}{c.pagina ? ` · página ${c.pagina}` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </Formulario>
          ) : null}
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              YouTube e TikTok
              <small>chegam depois da aprovação do Meta</small>
            </h2>
            <span className="chip">em breve</span>
          </div>
        </section>
      </div>

      {anuncios || ig ? (
        <div className="linha">
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <div className="cabeca">
              <h2>
                Ler agora
                <small>a INEZ lê sozinha a cada 3 horas; use para ver um número novo na hora</small>
              </h2>
            </div>
            <Formulario acao={lerAgora} botao="ler agora" classe="pilula">
              {null}
            </Formulario>
          </section>
        </div>
      ) : null}
    </>
  );
}
