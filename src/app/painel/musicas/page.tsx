import Link from "next/link";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { linkPublico } from "@/lib/site";
import { n, porcento, divisao, dataHora } from "@/lib/formato";
import type { Resumo } from "@/lib/resumo";
import { Copiar } from "@/components/Formulario";

export const metadata = { title: "Músicas" };

export default async function Musicas() {
  const s = await sessaoComArtista();
  const [{ data: links }, { data: resumo }, { data: checagens }] = await Promise.all([
    s.supabase.from("smart_links").select("id, slug, titulo, subtitulo, capa_url, no_ar, criado_em").eq("artista_id", s.atual.id).order("criado_em", { ascending: false }),
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias: 28 }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
  ]);
  const num = new Map(((resumo as Resumo | null)?.links ?? []).map((l) => [l.id, l]));
  const chec = new Map(((checagens ?? []) as { link_id: string; ok: boolean; erro: string; criado_em: string }[]).map((c) => [c.link_id, c]));

  return (
    <>
      <div className="cabeca" style={{ marginBottom: 8 }}>
        <div style={{ flex: "1 1 300px" }}>
          <h1 className="titulo-pagina">Músicas</h1>
          <p className="sub-pagina">
            Um link por música. Use o mesmo link na bio, nos stories e nos anúncios: a INEZ descobre sozinha de onde cada pessoa veio.
          </p>
        </div>
        {PODE.operar(s.papel) ? (
          <Link href="/painel/musicas/novo" className="pilula pilula--cheia">
            novo link
          </Link>
        ) : null}
      </div>
      <div className="linha">
        {(links ?? []).length === 0 ? (
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <p className="vazio">
              Nenhum link ainda.{" "}
              {PODE.operar(s.papel) ? (
                <Link className="pilula pilula--cheia" href="/painel/musicas/novo" style={{ marginLeft: 8 }}>
                  criar o primeiro link
                </Link>
              ) : null}
            </p>
          </section>
        ) : null}
        {(links ?? []).map((l) => {
          const st = num.get(l.id);
          const c = chec.get(l.id);
          const url = linkPublico(s.atual.slug, l.slug);
          return (
            <section key={l.id} className="cartao vidro" style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", gap: 14, alignItems: "center", minWidth: 0 }}>
                {l.capa_url ? (
                  <img src={l.capa_url} alt="" width={64} height={64} style={{ borderRadius: 16, objectFit: "cover", flex: "0 0 64px" }} />
                ) : (
                  <span aria-hidden="true" style={{ width: 64, height: 64, borderRadius: 16, background: "var(--soft)", flex: "0 0 64px" }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <Link href={`/painel/musicas/${l.id}`} style={{ textDecoration: "none" }}>
                      {l.titulo}
                    </Link>
                  </h2>
                  <p className="rotulo" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {url.replace(/^https:\/\//, "")}
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <span className="chip">{n(st?.visitas)} visitas</span>
                <span className="chip">{n(st?.cliques)} foram ouvir</span>
                <span className="chip">{porcento(divisao(st?.cliques, st?.visitas))}</span>
                {!l.no_ar ? <span className="chip chip--ruim">fora do ar</span> : null}
                {c && !c.ok ? <span className="chip chip--ruim" title={`${c.erro} · ${dataHora(c.criado_em)}`}>plataforma com problema</span> : null}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "auto" }}>
                <Copiar texto={url} />
                <a className="pilula" href={url} target="_blank" rel="noopener">
                  abrir
                </a>
                <Link className="pilula" href={`/painel/musicas/${l.id}#qr`}>
                  QR code
                </Link>
                <Link className="pilula" href={`/painel/musicas/${l.id}`}>
                  {PODE.operar(s.papel) ? "editar" : "detalhes"}
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
