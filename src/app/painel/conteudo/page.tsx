import Link from "next/link";
import { sessaoComArtista } from "@/lib/sessao";
import { compacto, dataCurta, n } from "@/lib/formato";
import { Barras } from "@/components/Grafico";

export const metadata = { title: "Conteúdo" };

const GENERO: Record<string, string> = { F: "mulheres", M: "homens", U: "não informado" };

export default async function Conteudo() {
  const s = await sessaoComArtista();
  const desde = new Date(Date.now() - 28 * 86400_000).toISOString();
  const [{ data: posts }, { data: dias }, { data: demo }, { data: con }] = await Promise.all([
    s.supabase.from("ig_posts").select("*").eq("artista_id", s.atual.id).order("publicado_em", { ascending: false }).limit(30),
    s.supabase.from("ig_conta_dia").select("data, seguidores, alcance").eq("artista_id", s.atual.id).order("data", { ascending: false }).limit(60),
    s.supabase.from("ig_demografia").select("recorte, chave, valor").eq("artista_id", s.atual.id),
    s.supabase.from("conexoes").select("estado").eq("artista_id", s.atual.id).eq("rede", "instagram").maybeSingle(),
  ]);
  const recentes = (posts ?? []).filter((p) => p.publicado_em && p.publicado_em >= desde);
  const vencedor = [...recentes].sort((a, b) => (b.alcance ?? 0) - (a.alcance ?? 0))[0];
  const seg = dias?.[0]?.seguidores ?? null;
  const segAntes = (dias ?? []).find((d) => d.data <= desde.slice(0, 10))?.seguidores ?? null;
  const media = recentes.length ? recentes.reduce((a, p) => a + (p.alcance ?? 0), 0) / recentes.length : 0;
  const idade = (demo ?? []).filter((d) => d.recorte === "idade").sort((a, b) => a.chave.localeCompare(b.chave));
  const genero = (demo ?? []).filter((d) => d.recorte === "genero").sort((a, b) => b.valor - a.valor);

  if (!con) {
    return (
      <>
        <h1 className="titulo-pagina">Conteúdo</h1>
        <section className="cartao vidro" style={{ marginTop: 24, maxWidth: 640 }}>
          <p className="sub-pagina" style={{ marginTop: 0 }}>
            Conecte o Instagram de {s.atual.nome} para ver alcance, salvos e compartilhamentos de cada post, e quem segue.
          </p>
          <p style={{ marginTop: 16 }}>
            <Link className="pilula pilula--cheia" href="/painel/contas">
              conectar
            </Link>
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <h1 className="titulo-pagina">Conteúdo</h1>
      <p className="sub-pagina">Instagram de {s.atual.nome} nos últimos 28 dias, como o Meta entrega.</p>
      <div className="linha">
        <section className="cartao vidro stat">
          <p className="rotulo">Seguidores</p>
          <p className="numero">{seg != null ? n(seg) : "—"}</p>
          <p style={{ margin: 0 }}>{seg != null && segAntes != null ? <span className="chip">{`${seg - segAntes >= 0 ? "+" : ""}${n(seg - segAntes)} no período`}</span> : null}</p>
        </section>
        <section className="cartao vidro stat">
          <p className="rotulo">Posts no período</p>
          <p className="numero">{n(recentes.length)}</p>
        </section>
        <section className="cartao vidro stat">
          <p className="rotulo">Alcance médio por post</p>
          <p className="numero">{compacto(media)}</p>
        </section>
        <section className="cartao vidro" style={{ flex: "2 1 360px" }}>
          <div className="cabeca">
            <h2>
              Vencedor do período
              <small>post com mais alcance</small>
            </h2>
          </div>
          {vencedor ? (
            <a href={vencedor.link} target="_blank" rel="noopener" style={{ display: "flex", gap: 16, alignItems: "center", textDecoration: "none" }}>
              {vencedor.miniatura_url ? <img src={vencedor.miniatura_url} alt="" width={80} height={80} style={{ borderRadius: 16, objectFit: "cover", flex: "0 0 80px" }} /> : null}
              <span style={{ minWidth: 0 }}>
                <span className="numero" style={{ fontSize: 22 }}>
                  {compacto(vencedor.alcance)} <small>de alcance · {vencedor.formato}</small>
                </span>
                <span className="rotulo" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {vencedor.legenda}
                </span>
              </span>
            </a>
          ) : (
            <p className="rotulo">Sem posts no período.</p>
          )}
        </section>
      </div>

      <div className="nivel">
        <b>2 · Manager</b>
        <span>post a post e quem segue</span>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "2 1 520px" }}>
          <div className="cabeca">
            <h2>Posts recentes</h2>
          </div>
          <div className="tabela-rola">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Data</th>
                  <th className="num">Alcance</th>
                  <th className="num">Curtidas</th>
                  <th className="num">Salvos</th>
                  <th className="num">Compart.</th>
                </tr>
              </thead>
              <tbody>
                {(posts ?? []).map((p) => (
                  <tr key={p.midia_id}>
                    <td style={{ maxWidth: 340 }}>
                      <a href={p.link} target="_blank" rel="noopener" style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none" }}>
                        {p.miniatura_url ? (
                          <img src={p.miniatura_url} alt="" width={44} height={44} loading="lazy" style={{ borderRadius: 10, objectFit: "cover", flex: "0 0 44px", background: "var(--soft)" }} />
                        ) : (
                          <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 10, background: "var(--soft)", flex: "0 0 44px" }} />
                        )}
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                          {p.formato} · {p.legenda || "sem legenda"}
                        </span>
                      </a>
                    </td>
                    <td>{dataCurta(p.publicado_em)}</td>
                    <td className="num">{p.alcance != null ? n(p.alcance) : "—"}</td>
                    <td className="num">{p.curtidas != null ? n(p.curtidas) : "—"}</td>
                    <td className="num">{p.salvos != null ? n(p.salvos) : "—"}</td>
                    <td className="num">{p.compartilhamentos != null ? n(p.compartilhamentos) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Quem segue
              <small>gênero e idade, como o Instagram informa (contas com 100+ seguidores)</small>
            </h2>
          </div>
          <Barras itens={genero.map((g) => ({ nome: GENERO[g.chave] ?? g.chave, n: g.valor }))} />
          <div style={{ marginTop: 20 }}>
            <Barras itens={idade.map((g) => ({ nome: g.chave, n: g.valor }))} />
          </div>
        </section>
      </div>
    </>
  );
}
