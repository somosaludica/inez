import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { linkPublico } from "@/lib/site";
import { PLATAFORMAS, type PlataformaDoLink } from "@/lib/plataformas";
import { Copiar, Formulario } from "@/components/Formulario";
import { CampoCapa, CampoPlataforma } from "@/components/CamposLink";
import { apagarLink, buscarDeNovo, salvarLink } from "../acoes";
import { lerPlaylistSpotify, playlistDoDestino } from "@/lib/playlist";

export const metadata = { title: "Link" };

export default async function EditarLink({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { id } = await params;
  const { novo } = await searchParams;
  const s = await sessaoComArtista();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: l } = await s.supabase.from("smart_links").select("*").eq("id", id).eq("artista_id", s.atual.id).maybeSingle();
  if (!l) notFound();
  const url = linkPublico(s.atual.slug, l.slug);
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#060e14", light: "#ffffff" } });
  const plataformas = (l.plataformas ?? []) as PlataformaDoLink[];
  const pode = PODE.operar(s.papel);
  const achadas = plataformas.filter((p) => p.url).length;
  // Link de playlist: mostra qual música abre tocando agora.
  const spUrl = plataformas.find((p) => p.chave === "spotify")?.url;
  const idPl = playlistDoDestino(spUrl);
  const pl = idPl ? await lerPlaylistSpotify(idPl) : null;
  const faixaAtual = spUrl?.match(/track\/([A-Za-z0-9]{22})/)?.[1];
  const segueAPrimeira = plataformas.find((p) => p.chave === "spotify")?.auto !== false;
  const tocando = pl?.faixas.find((f) => f.id === faixaAtual);

  return (
    <>
      <p style={{ margin: "0 0 12px" }}>
        <Link href="/painel/musicas" className="rotulo">
          ← Músicas
        </Link>
      </p>
      <h1 className="titulo-pagina">{l.titulo}</h1>
      {novo ? (
        <p className="aviso aviso--ok" style={{ marginTop: 12 }} role="status">
          Link criado. {achadas ? `Achei ${achadas} plataforma${achadas > 1 ? "s" : ""}.` : "Nenhuma plataforma achada ainda."} Confira abaixo e salve se mudar algo.
        </p>
      ) : null}

      {idPl ? (
        <p className={`aviso ${segueAPrimeira && pl?.primeira && pl.primeira.id !== faixaAtual ? "aviso--ruim" : "aviso--ok"}`} style={{ marginTop: 12 }} role="status">
          Link de playlist{pl?.nome ? `: ${pl.nome}` : ""}. No app do Spotify ele abre a playlist já tocando{" "}
          {tocando ? `“${tocando.titulo}”${tocando.artista ? ` (${tocando.artista})` : ""}` : "a música escolhida"}. Para trocar, use o seletor “Música que abre tocando”, logo abaixo.
          {segueAPrimeira && pl?.primeira && pl.primeira.id !== faixaAtual ? " A primeira música da playlist mudou: salve ou clique em buscar agora para atualizar." : ""}
        </p>
      ) : null}

      <div className="linha">
        <section className="cartao vidro" style={{ flex: "2 1 420px" }}>
          <div className="cabeca">
            <h2>
              Endereço para divulgar
              <small>o mesmo em todo lugar; a origem é lida sozinha</small>
            </h2>
          </div>
          <p className="numero" style={{ fontSize: 18, whiteSpace: "normal", wordBreak: "break-all" }}>
            {url.replace(/^https:\/\//, "")}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            <Copiar texto={url} />
            <a className="pilula" href={url} target="_blank" rel="noopener">
              abrir como fã
            </a>
            <Link className="pilula" href="/painel/conta#testar">
              testar contando eventos
            </Link>
          </div>
        </section>
        <section id="qr" className="cartao vidro" style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, scrollMarginTop: 24 }}>
          <div style={{ width: 180, background: "#fff", borderRadius: 16, padding: 10 }} dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label={`QR code de ${url}`} />
          <a className="pilula" download={`qr-${l.slug}.svg`} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`}>
            baixar QR
          </a>
        </section>
      </div>

      {pode ? (
        <div className="linha">
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <Formulario acao={salvarLink} botao="salvar">
              <input type="hidden" name="id" value={l.id} />
              <div className="grade">
                <label className="campo">
                  <span>Nome da música</span>
                  <input name="titulo" defaultValue={l.titulo} required maxLength={140} />
                </label>
                <label className="campo">
                  <span>Linha de baixo (opcional)</span>
                  <input name="subtitulo" defaultValue={l.subtitulo} maxLength={140} placeholder={s.atual.nome} />
                </label>
                <label className="campo">
                  <span>Endereço</span>
                  <input name="slug" defaultValue={l.slug} required maxLength={80} pattern="[a-z0-9-]+" />
                  <small>Mudar quebra o link já divulgado.</small>
                </label>
              </div>
              <label className="campo">
                <span>Mensagem para quem ouve (opcional, até 280 caracteres)</span>
                <textarea name="mensagem" defaultValue={l.mensagem ?? ""} maxLength={280} rows={3} placeholder="aparece abaixo do título, na página do fã" />
              </label>
              {idPl ? (
                <label className="campo">
                  <span>Música que abre tocando</span>
                  {pl?.faixas.length ? (
                    <select name="faixa_playlist" defaultValue={segueAPrimeira ? "" : (faixaAtual ?? "")}>
                      <option value="">Sempre a primeira da playlist (hoje: {pl.primeira?.titulo ?? "—"}); acompanha se a ordem mudar</option>
                      {pl.faixas.map((f, i) => (
                        <option key={f.id} value={f.id}>
                          {i + 1}. {f.titulo}
                          {f.artista ? ` · ${f.artista}` : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="aviso aviso--ruim">Não consegui ler as músicas da playlist agora. Recarregue a página em instantes.</span>
                  )}
                  <small>Escolhendo uma música da lista, ela fica fixa mesmo que a ordem da playlist mude. Depois de ouvir, a playlist segue a partir dela.</small>
                </label>
              ) : null}
              <CampoCapa valor={l.capa_url ?? ""} titulo={l.titulo} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 24px" }}>
                <label className="troca">
                  <input type="checkbox" name="no_ar" value="1" defaultChecked={l.no_ar} />
                  <span>No ar</span>
                </label>
                <label className="troca">
                  <input type="checkbox" name="pede_contato" value="1" defaultChecked={l.pede_contato} />
                  <span>Pedir e-mail na volta do fã</span>
                </label>
              </div>
              <h3 style={{ margin: "8px 0 0", fontSize: 16, fontWeight: 500 }}>
                Plataformas
                <small className="mudo" style={{ display: "block", marginTop: 3, fontSize: 12, fontWeight: 400 }}>
                  confira cada link em &quot;abrir&quot;; a caixa da direita mostra ou esconde a plataforma na página do fã
                </small>
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {Object.entries(PLATAFORMAS).map(([chave, nome]) => {
                  const p = plataformas.find((x) => x.chave === chave);
                  return (
                    <div key={chave} className="plataforma-linha" style={{ display: "grid", gridTemplateColumns: "minmax(110px, 150px) minmax(0, 1fr) auto auto", gap: 12, alignItems: "center" }}>
                      <CampoPlataforma chave={chave} nome={nome} valor={p?.url ?? ""} auto={Boolean(p?.auto)} />
                      <label className="troca" title="Mostrar na página">
                        <input type="checkbox" name={`ativo_${chave}`} value="1" defaultChecked={p?.ativo !== false} />
                        <span className="esconder">Mostrar {nome} na página</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </Formulario>
          </section>
        </div>
      ) : null}

      {pode ? (
        <div className="linha">
          <section className="cartao vidro">
            <div className="cabeca">
              <h2>
                Buscar as plataformas de novo
                <small>útil no dia do lançamento; não troca o que foi digitado à mão</small>
              </h2>
            </div>
            <Formulario acao={buscarDeNovo} botao="buscar agora" classe="pilula">
              <input type="hidden" name="id" value={l.id} />
            </Formulario>
          </section>
          <section className="cartao vidro">
            <div className="cabeca">
              <h2>
                Apagar link
                <small>o endereço para de funcionar; os números já contados continuam</small>
              </h2>
            </div>
            <form action={apagarLink} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <input type="hidden" name="id" value={l.id} />
              <label className="troca">
                <input type="checkbox" required />
                <span>Sim, apagar este link</span>
              </label>
              <button className="pilula pilula--perigo" type="submit">
                apagar
              </button>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
