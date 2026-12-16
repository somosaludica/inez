import "./relatorio.css";
import { sessaoComArtista } from "@/lib/sessao";
import { periodo, SECOES, type SecaoId } from "@/lib/relatorio";
import type { Resumo } from "@/lib/resumo";
import { brl, compacto, dataCurta, divisao, MOTIVO, n, nomeOrigem, nomePais, porcento, UF } from "@/lib/formato";
import { nomePlataforma } from "@/lib/plataformas";
import { Imprimir } from "@/components/Imprimir";

export const dynamic = "force-dynamic";
export const metadata = { title: "Relatório" };

type Busca = { p?: string; de?: string; ate?: string; s?: string; anexo?: string; link?: string };

/** O deck do relatório (16:9). Desenho próprio para PDF: todo gráfico tem os números impressos. */
export default async function Deck({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams;
  const s = await sessaoComArtista();
  const per = periodo(q.p ?? "28", q.de, q.ate);
  const validas = new Set(SECOES.map((x) => x.id));
  const secoes = (q.s ?? SECOES.map((x) => x.id).join(",")).split(",").filter((x): x is SecaoId => validas.has(x as SecaoId));
  const tem = (id: SecaoId) => secoes.includes(id);

  const [{ data }, { data: chec }] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias: per.dias, ate: per.ate }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
  ]);
  const r = data as Resumo | null;
  if (!r) return <p style={{ padding: 40 }}>Não consegui ler os números. Feche esta aba e tente de novo.</p>;
  const { data: posts } = tem("conteudo")
    ? await s.supabase
        .from("ig_posts")
        .select("midia_id, formato, legenda, alcance, curtidas, salvos, compartilhamentos, publicado_em")
        .eq("artista_id", s.atual.id)
        .gte("publicado_em", `${r.de}T00:00:00-03:00`)
        .lte("publicado_em", `${r.ate}T23:59:59-03:00`)
        .order("alcance", { ascending: false, nullsFirst: false })
        .limit(6)
    : { data: [] };

  const links = q.link ? r.links.filter((l) => l.id === q.link) : r.links;
  const nome = s.atual.nome;
  const taxa = divisao(r.cliques, r.visitas);
  const cpa = divisao(r.meta.gasto, r.meta.conversoes);
  const temMeta = r.meta.anuncios.length > 0 || r.meta.gasto > 0;
  const temIg = r.ig.seguidores != null;
  const fora = ((chec ?? []) as { ok: boolean }[]).filter((c) => !c.ok).length;
  const origemTop = r.origens.find((o) => o.visitas > 0);
  const totalPaises = r.paises.reduce((a, b) => a + b.n, 0);
  const totalBr = r.estados.reduce((a, b) => a + b.n, 0);
  const gerado = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const total = 2 + SECOES.filter((x) => tem(x.id)).reduce((a, x) => a + x.slides, 0) + (q.anexo === "1" ? 1 : 0);
  let pagina = 0;
  const Rodape = () => {
    pagina++;
    return (
      <footer className="sl__rodape">
        <span>INEZ · {nome} · {dataCurta(r.de)} a {dataCurta(r.ate)}</span>
        <span>
          {pagina} / {total}
        </span>
      </footer>
    );
  };

  const resumo: string[] = [];
  if (r.visitas) resumo.push(`${n(r.visitas)} visitas aos links e ${n(r.cliques)} plays: taxa de conversão de ${Math.round(taxa * 100)}% (de quem abriu, quantos foram ouvir).`);
  if (origemTop && r.visitas) resumo.push(`${nomeOrigem(origemTop.origem)} trouxe ${Math.round((origemTop.visitas / r.visitas) * 100)}% das visitas.`);
  if (temMeta) resumo.push(`${brl(r.meta.gasto)} investidos em anúncios, ${n(r.meta.conversoes)} conversões como o Meta conta${Number.isFinite(cpa) ? `, ${brl(cpa)} cada` : ""}.`);
  if (temIg && r.ig.seguidores_antes != null) {
    const g = (r.ig.seguidores ?? 0) - r.ig.seguidores_antes;
    resumo.push(`Instagram: ${n(r.ig.seguidores)} seguidores, ${g >= 0 ? "+" : ""}${n(g)} no período.`);
  }
  if (r.fas_periodo) resumo.push(`${n(r.fas_periodo)} ${r.fas_periodo === 1 ? "fã deixou" : "fãs deixaram"} o contato.`);
  if (!resumo.length) resumo.push("Sem movimento registrado neste período.");
  for (let k = 0; k < resumo.length; k++) resumo[k] = resumo[k].charAt(0).toUpperCase() + resumo[k].slice(1);

  return (
    <div className="deck">
      <Imprimir />

      {/* Capa */}
      <section className="sl sl--capa">
        <p className="sl__selo">INEZ · RELATÓRIO</p>
        <h1>{nome}</h1>
        <p className="sl__sub">
          {per.rotulo} · {dataCurta(r.de)} a {dataCurta(r.ate)}
          {q.link && links[0] ? ` · ${links[0].titulo}` : ""}
        </p>
        <img className="sl__orbita" src="/orbita-ludica.svg" alt="" />
        <p className="sl__gerado">Gerado em {gerado} · INEZ powered by Lúdica</p>
        <Rodape />
      </section>

      {/* Resumo */}
      <section className="sl">
        <p className="sl__selo">RESUMO DA INEZ</p>
        <h2>O período em poucas linhas</h2>
        <div className="sl__colunas">
          <ol className="sl__frases">
            {resumo.slice(0, 5).map((t, k) => (
              <li key={k}>
                <span>0{k + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <div className="sl__kpis">
            <Kpi r="Visitas" v={n(r.visitas)} />
            <Kpi r="Plays" v={n(r.cliques)} />
            <Kpi r="Taxa de play" v={porcento(taxa)} />
            <Kpi r="Investido" v={temMeta ? brl(r.meta.gasto) : "sem dado"} />
            <Kpi r="Conversões (Meta)" v={temMeta ? n(r.meta.conversoes) : "sem dado"} />
            <Kpi r="Custo por conversão" v={temMeta && Number.isFinite(cpa) ? brl(cpa) : "sem dado"} quente />
          </div>
        </div>
        <Rodape />
      </section>

      {tem("musicas") ? (
        <>
          <section className="sl">
            <p className="sl__selo">PERFORMANCE DAS MÚSICAS</p>
            <h2>Visitas e plays por dia</h2>
            <Linhas
              rotulos={r.serie.map((d) => dataCurta(d.d))}
              series={[
                { nome: "visitas", cor: "#ffffff", v: r.serie.map((d) => d.visitas) },
                { nome: "plays", cor: "#f3901f", v: r.serie.map((d) => d.cliques) },
              ]}
            />
            <Rodape />
          </section>
          <section className="sl">
            <p className="sl__selo">PERFORMANCE DAS MÚSICAS</p>
            <h2>Música a música</h2>
            <Tabela
              cab={["Música", "Visitas", "Plays", "Taxa"]}
              linhas={links.slice(0, 10).map((l) => [l.titulo, n(l.visitas), n(l.cliques), porcento(divisao(l.cliques, l.visitas))])}
              vazio="Nenhum link no período."
            />
            <div className="sl__lado">
              <h3>Para onde foram ouvir</h3>
              <BarrasImp itens={r.plataformas.map((p) => ({ nome: nomePlataforma(p.plataforma), n: p.n }))} />
            </div>
            <Rodape />
          </section>
        </>
      ) : null}

      {tem("campanhas") ? (
        <>
          <section className="sl">
            <p className="sl__selo">CAMPANHAS E ANÚNCIOS · COMO O META REPORTA</p>
            <h2>Investimento e resultado</h2>
            {temMeta ? (
              <>
                <div className="sl__kpis sl__kpis--linha">
                  <Kpi r="Investido" v={brl(r.meta.gasto)} />
                  <Kpi r="Conversões" v={n(r.meta.conversoes)} />
                  <Kpi r="Custo por conversão" v={Number.isFinite(cpa) ? brl(cpa) : "—"} quente />
                  <Kpi r="Impressões" v={compacto(r.meta.impressoes)} />
                  <Kpi r="Cliques" v={n(r.meta.cliques)} />
                </div>
                <Linhas
                  baixo
                  rotulos={r.serie.map((d) => dataCurta(d.d))}
                  series={[
                    { nome: "investido", cor: "#c2353b", v: r.serie.map((d) => Number(d.gasto)), brl: true },
                    { nome: "conversões", cor: "#f3901f", v: r.serie.map((d) => Number(d.conversoes)) },
                  ]}
                />
              </>
            ) : (
              <p className="sl__semdado">sem dado de anúncios neste período</p>
            )}
            <Rodape />
          </section>
          <section className="sl">
            <p className="sl__selo">CAMPANHAS E ANÚNCIOS · COMO O META REPORTA</p>
            <h2>O que cada anúncio rendeu</h2>
            <Tabela
              cab={["Anúncio", "Gasto", "Conversões", "Por conversão"]}
              linhas={r.meta.anuncios.slice(0, 8).map((a) => [a.nome || a.id, brl(a.gasto), n(a.conversoes), Number.isFinite(divisao(a.gasto, a.conversoes)) ? brl(divisao(a.gasto, a.conversoes)) : "—"])}
              vazio="sem dado de anúncios neste período"
            />
            <Rodape />
          </section>
        </>
      ) : null}

      {tem("redes") ? (
        <section className="sl">
          <p className="sl__selo">REDES SOCIAIS</p>
          <h2>Instagram</h2>
          {temIg ? (
            <div className="sl__kpis sl__kpis--linha">
              <Kpi r="Seguidores" v={n(r.ig.seguidores)} />
              <Kpi r="Variação no período" v={r.ig.seguidores_antes != null ? `${(r.ig.seguidores ?? 0) - r.ig.seguidores_antes >= 0 ? "+" : ""}${n((r.ig.seguidores ?? 0) - r.ig.seguidores_antes)}` : "sem dado"} quente />
              <Kpi r="Alcance da conta" v={r.ig.alcance ? compacto(r.ig.alcance) : "sem dado"} />
            </div>
          ) : (
            <p className="sl__semdado">Instagram não conectado: sem dado</p>
          )}
          <p className="sl__nota">YouTube e TikTok entram quando forem conectados.</p>
          <Rodape />
        </section>
      ) : null}

      {tem("conteudo") ? (
        <section className="sl">
          <p className="sl__selo">CONTEÚDO</p>
          <h2>Posts que mais alcançaram</h2>
          <Tabela
            cab={["Post", "Data", "Alcance", "Curtidas", "Salvos", "Compart."]}
            linhas={(posts ?? []).map((p) => [`${p.formato} · ${(p.legenda ?? "").slice(0, 60) || "sem legenda"}`, dataCurta(p.publicado_em), p.alcance != null ? n(p.alcance) : "—", p.curtidas != null ? n(p.curtidas) : "—", p.salvos != null ? n(p.salvos) : "—", p.compartilhamentos != null ? n(p.compartilhamentos) : "—"])}
            vazio="sem dado de posts neste período"
          />
          <Rodape />
        </section>
      ) : null}

      {tem("publico") ? (
        <section className="sl">
          <p className="sl__selo">PÚBLICO · LOCALIZAÇÃO APROXIMADA</p>
          <h2>Onde está quem ouve</h2>
          <div className="sl__tres">
            <div>
              <h3>Estados</h3>
              <BarrasImp itens={r.estados.slice(0, 7).map((e) => ({ nome: UF[e.estado] ?? e.estado, n: e.n }))} total={totalBr} />
            </div>
            <div>
              <h3>Países</h3>
              <BarrasImp itens={r.paises.slice(0, 7).map((p) => ({ nome: nomePais(p.pais), n: p.n }))} total={totalPaises} />
            </div>
            <div>
              <h3>Cidades</h3>
              <BarrasImp itens={r.cidades.slice(0, 7).map((c) => ({ nome: c.cidade, n: c.n }))} />
            </div>
          </div>
          <Rodape />
        </section>
      ) : null}

      {tem("trafego") ? (
        <section className="sl">
          <p className="sl__selo">TRÁFEGO</p>
          <h2>De onde vieram e onde a página abriu</h2>
          <div className="sl__tres sl__tres--dois">
            <div>
              <h3>Origem das visitas</h3>
              <BarrasImp itens={r.origens.slice(0, 7).map((o) => ({ nome: nomeOrigem(o.origem), n: o.visitas }))} />
            </div>
            <div>
              <h3>App em que a página abriu</h3>
              <BarrasImp itens={Object.entries(r.apps).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ nome: k === "navegador" ? "navegador" : `dentro do ${k}`, n: v }))} />
            </div>
          </div>
          <Rodape />
        </section>
      ) : null}

      {tem("fas") ? (
        <section className="sl">
          <p className="sl__selo">FÃS</p>
          <h2>Quem quer saber do próximo lançamento</h2>
          <div className="sl__kpis sl__kpis--linha">
            <Kpi r="Contatos no período" v={n(r.fas_periodo)} quente />
            <Kpi r="Total na lista" v={n(r.fas)} />
            <Kpi r="Seguiram a playlist" v={n(r.playlist)} />
          </div>
          <p className="sl__nota">Por privacidade, os contatos não entram no relatório. A lista é exportada no painel, em Fãs.</p>
          <Rodape />
        </section>
      ) : null}

      {tem("saude") ? (
        <section className="sl">
          <p className="sl__selo">SAÚDE DOS LINKS</p>
          <h2>Filtro de robôs e detector</h2>
          <div className="sl__tres sl__tres--dois">
            <div>
              <h3>
                {n(r.barrados)} acessos barrados · filtro {r.filtro.ligado ? "ligado" : "desligado"}
              </h3>
              <BarrasImp itens={Object.entries(r.motivos).sort((a, b) => b[1] - a[1]).map(([m, v]) => ({ nome: MOTIVO[m] ?? m, n: v }))} />
            </div>
            <div>
              <h3>Detector</h3>
              <p className="sl__texto">{fora ? `${fora} link com problema na última checagem.` : "Todos os links checados estavam abrindo na última checagem."}</p>
            </div>
          </div>
          <Rodape />
        </section>
      ) : null}

      {q.anexo === "1" ? (
        <section className="sl">
          <p className="sl__selo">ANEXO · BACKOFFICE</p>
          <h2>Detalhe completo dos anúncios</h2>
          <Tabela
            pequena
            cab={["Anúncio", "Campanha", "Gasto", "Impressões", "Cliques", "Conversões"]}
            linhas={r.meta.anuncios.slice(0, 14).map((a) => [a.nome || a.id, a.campanha, brl(a.gasto), n(a.impressoes), n(a.cliques), n(a.conversoes)])}
            vazio="sem dado de anúncios neste período"
          />
          <Rodape />
        </section>
      ) : null}
    </div>
  );
}

function Kpi({ r, v, quente }: { r: string; v: string; quente?: boolean }) {
  return (
    <div className="sl__kpi">
      <span>{r}</span>
      <b style={quente ? { color: "#f3901f" } : undefined}>{v}</b>
    </div>
  );
}

function BarrasImp({ itens, total }: { itens: { nome: string; n: number }[]; total?: number }) {
  if (!itens.length) return <p className="sl__semdado">sem dado</p>;
  const max = Math.max(1, ...itens.map((i) => i.n));
  const soma = total ?? itens.reduce((a, b) => a + b.n, 0);
  return (
    <ul className="sl__barras">
      {itens.map((i) => (
        <li key={i.nome}>
          <span>{i.nome}</span>
          <span>
            {n(i.n)} · {Math.round((i.n / Math.max(1, soma)) * 100)}%
          </span>
          <i style={{ width: `${(i.n / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

function Tabela({ cab, linhas, vazio, pequena }: { cab: string[]; linhas: string[][]; vazio: string; pequena?: boolean }) {
  if (!linhas.length) return <p className="sl__semdado">{vazio}</p>;
  return (
    <table className={`sl__tabela ${pequena ? "sl__tabela--pequena" : ""}`}>
      <thead>
        <tr>
          {cab.map((c, k) => (
            <th key={c} className={k ? "num" : undefined}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={i}>
            {l.map((c, k) => (
              <td key={k} className={k ? "num" : undefined}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Gráfico de linha impresso: escala única, com total e pico de cada série escritos. */
function Linhas({ rotulos, series, baixo }: { rotulos: string[]; series: { nome: string; cor: string; v: number[]; brl?: boolean }[]; baixo?: boolean }) {
  const W = 1120;
  const H = baixo ? 250 : 380;
  const N = rotulos.length;
  const x = (k: number) => (N <= 1 ? W / 2 : (k / (N - 1)) * W);
  const fmt = (s: { brl?: boolean }, v: number) => (s.brl ? brl(v) : n(v));
  return (
    <div className="sl__grafico">
      <ul className="sl__legenda">
        {series.map((s) => {
          const tot = s.v.reduce((a, b) => a + b, 0);
          const pico = Math.max(0, ...s.v);
          const kp = s.v.indexOf(pico);
          return (
            <li key={s.nome}>
              <i style={{ background: s.cor }} />
              {s.nome}: <b>{fmt(s, tot)}</b> no período · pico de {fmt(s, pico)} em {rotulos[kp]}
            </li>
          );
        })}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="#26303a" strokeWidth="1" />
        ))}
        {series.map((s) => {
          // Contagens dividem a escala; reais têm a sua.
          const max = Math.max(1, ...series.filter((o) => Boolean(o.brl) === Boolean(s.brl)).flatMap((o) => o.v));
          const y = (v: number) => H - 8 - (v / max) * (H - 24);
          return <polyline key={s.nome} points={s.v.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={s.cor} strokeWidth="3" strokeLinejoin="round" />;
        })}
      </svg>
      <div className="sl__eixo">
        <span>{rotulos[0]}</span>
        <span>{rotulos[N - 1]}</span>
      </div>
    </div>
  );
}
