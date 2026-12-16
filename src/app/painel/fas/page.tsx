import { sessaoComArtista, PODE } from "@/lib/sessao";
import { dataHora, n, nomeOrigem } from "@/lib/formato";
import { apagarFa } from "./acoes";

export const metadata = { title: "Fãs" };

export default async function Fas() {
  const s = await sessaoComArtista();
  const ver = PODE.verFas(s.papel);
  const { data: total } = await s.supabase.rpc("contagem_fas", { a: s.atual.id });
  const { data: fas } = ver
    ? await s.supabase.from("fas").select("id, email, whatsapp, nome, origem, cidade, consentiu_em, link_id").eq("artista_id", s.atual.id).order("criado_em", { ascending: false }).limit(500)
    : { data: [] };
  const { data: links } = await s.supabase.from("smart_links").select("id, titulo").eq("artista_id", s.atual.id);
  const titulo = new Map((links ?? []).map((l) => [l.id, l.titulo]));

  return (
    <>
      <div className="cabeca" style={{ marginBottom: 8 }}>
        <div style={{ flex: "1 1 300px" }}>
          <h1 className="titulo-pagina">Fãs</h1>
          <p className="sub-pagina">
            Quem deixou o e-mail na volta do link, com consentimento registrado. {n(total)} {Number(total) === 1 ? "pessoa" : "pessoas"} até agora.
          </p>
        </div>
        {PODE.exportarFas(s.papel) ? (
          <a className="pilula pilula--cheia" href="/api/painel/fas" download>
            exportar planilha
          </a>
        ) : null}
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          {!ver ? (
            <p className="vazio">A lista com os contatos é vista só pelo artista e pelo dono da conta. Aqui aparece só o total.</p>
          ) : (fas ?? []).length === 0 ? (
            <p className="vazio">Ninguém deixou contato ainda. A caixa aparece para quem volta à página depois de ir ouvir.</p>
          ) : (
            <div className="tabela-rola">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Contato</th>
                    <th>Música</th>
                    <th>Veio de</th>
                    <th>Cidade</th>
                    <th>Quando</th>
                    {PODE.apagarFa(s.papel) ? <th /> : null}
                  </tr>
                </thead>
                <tbody>
                  {(fas ?? []).map((f) => (
                    <tr key={f.id}>
                      <td>{f.email ?? f.whatsapp}</td>
                      <td>{f.link_id ? titulo.get(f.link_id) : "—"}</td>
                      <td>{nomeOrigem(f.origem)}</td>
                      <td>{f.cidade || "—"}</td>
                      <td>{dataHora(f.consentiu_em)}</td>
                      {PODE.apagarFa(s.papel) ? (
                        <td className="num">
                          <form action={apagarFa}>
                            <input type="hidden" name="id" value={f.id} />
                            <button className="pilula pilula--perigo" type="submit" aria-label={`Apagar os dados de ${f.email ?? f.whatsapp}`}>
                              apagar
                            </button>
                          </form>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      <p className="rotulo" style={{ marginTop: 16 }}>
        Pedido de exclusão de um fã chega pela página de exclusão de dados; o dono apaga aqui.
      </p>
    </>
  );
}
