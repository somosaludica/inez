import Link from "next/link";
import { PODE, type Papel } from "@/lib/sessao-tipos";
import { brl, compacto, dataCurta, dataHora, divisao, n, nomeOrigem, porcento, MOTIVO } from "@/lib/formato";
import { nomePlataforma } from "@/lib/plataformas";
import { Barras, Grafico } from "@/components/Grafico";
import type { Resumo } from "@/lib/resumo";
import { TabelaAnuncios, type ExtraAnuncio } from "@/components/TabelaAnuncios";
import { nomeEvento } from "@/lib/eventos";
import { GaleriaCriativos, GaleriaPosts, type PostTop } from "@/components/Galerias";
import { melhoresCriativos, type VariacaoSeguidores } from "@/lib/home";
import { GraficoHome, type SerieEventos, type SerieLink } from "@/components/GraficoHome";

export function HomeView({
  r,
  anuncios,
  antes = null,
  checagens,
  papel,
  nome: nomeArtista,
  dias = 28,
  extras = {},
  campanhas = {},
  nomesCampanhas = {},
  seriesLinks = [],
  eventos = null,
  personalizado = null,
  limite = "",
  hoje = "",
  caidas = [],
  anunciosTabela = null,
  anuncioPeriodo = null,
  consulta = {},
  seguidores = null,
  posts = [],
  eventosErro = "",
}: {
  r: Resumo;
  anuncios?: Resumo["meta"]["anuncios"];
  antes?: Resumo | null;
  checagens: { ok: boolean }[];
  papel: Papel;
  nome: string;
  dias?: number;
  extras?: Record<string, ExtraAnuncio>;
  campanhas?: Record<string, { estado: string }>;
  nomesCampanhas?: Record<string, string>;
  seriesLinks?: SerieLink[];
  eventos?: SerieEventos | null;
  personalizado?: { de: string; ate: string } | null;
  limite?: string;
  hoje?: string;
  caidas?: string[];
  /** Anúncios do período próprio da tabela, quando escolhido; senão a tabela usa os da página. */
  anunciosTabela?: (Resumo["meta"]["anuncios"][number] & { resultado: number; evento: string })[] | null;
  anuncioPeriodo?: { dias: number | null; de: string; ate: string } | null;
  /** Período da página, para os links da tabela não mudarem o resto. */
  consulta?: Record<string, string>;
  seguidores?: VariacaoSeguidores;
  posts?: PostTop[];
  /** Só para o Dono: erro do banco ao ler eventos ou criativos (migração faltando, por exemplo). */
  eventosErro?: string;
}) {
  const s = { papel };
  const taxa = divisao(r.cliques, r.visitas);
  const custoConv = divisao(r.meta.gasto, r.meta.conversoes);
  const origemTop = r.origens.find((o) => o.cliques > 0) ?? r.origens[0];
  const nome = nomeArtista;
  const sinal = (g: number) => `${g >= 0 ? "+" : ""}${n(g)}`;
  const tomGanho = (g: number) => (g > 0 ? "bom" : g < 0 ? "ruim" : "neutro") as "bom" | "ruim" | "neutro";
  // "hoje" é o período de 1 dia: os textos falam "hoje", não "últimos 1 dias".
  const quando = personalizado ? "no período" : dias === 1 ? "hoje" : `nos últimos ${dias} dias`;
  const curto = personalizado ? "período" : dias === 1 ? "hoje" : `${dias} dias`;
  const todos = anuncios ?? r.meta.anuncios;
  const criativos = melhoresCriativos(todos.map((a) => ({ ...a, resultado: a.conversoes > 0 ? a.conversoes : (extras[a.id]?.resultado ?? 0) }))).map((a) => ({
    id: a.id,
    nome: a.nome,
    campanha: a.campanha,
    estado: extras[a.id]?.estado ?? "",
    miniatura: extras[a.id]?.miniatura ?? null,
    link: extras[a.id]?.link ?? "",
    gasto: a.gasto,
    impressoes: a.impressoes,
    cliques: a.cliques,
    resultado: a.resultado,
    evento: nomeEvento(extras[a.id]?.evento),
  }));
  const daTabela = anunciosTabela ?? todos;
  /** Link que muda só o período da tabela de anúncios e volta para ela. */
  const naTabela = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...consulta, ...extra }).toString();
    return `/painel${p ? `?${p}` : ""}#anuncios`;
  };
  const fora = (checagens ?? []).filter((c: { ok: boolean }) => !c.ok);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <nav className="periodo" aria-label="Período">
            {[1, 7, 28, 90].map((d) => (
              <Link key={d} href={d === 28 ? "/painel" : `/painel?dias=${d}`} aria-current={!personalizado && d === dias ? "true" : undefined}>
                {d === 1 ? "hoje" : `${d} dias`}
              </Link>
            ))}
          </nav>
          <details className="periodo-livre" open={Boolean(personalizado)}>
            <summary aria-current={personalizado ? "true" : undefined}>{personalizado ? `${dataCurta(personalizado.de)} a ${dataCurta(personalizado.ate)}` : "escolher datas"}</summary>
            <form action="/painel" method="get">
              <label>
                <span>de</span>
                <input type="date" name="de" required min={limite} max={hoje} defaultValue={personalizado?.de ?? ""} />
              </label>
              <label>
                <span>até</span>
                <input type="date" name="ate" required min={limite} max={hoje} defaultValue={personalizado?.ate ?? hoje} />
              </label>
              <button type="submit" className="pilula pilula--cheia">
                ver
              </button>
            </form>
          </details>
        </div>
        {caidas.length ? (
          <p className="aviso aviso--ruim" role="alert" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <span>
              {caidas.map((c) => (c === "meta_ads" ? "Os anúncios" : "O Instagram")).join(" e ")} {caidas.length > 1 ? "pararam" : "parou"} de ler: os números abaixo podem estar desatualizados.
            </span>
            <Link className="pilula" href="/painel/contas">
              reconectar
            </Link>
          </p>
        ) : null}
      </div>
      {/* Nível 1 — artista */}
      <div className="linha" style={{ marginTop: 0 }}>
        <section className="heroi">
          <div>
            <p style={{ margin: "0 0 18px" }}>
              <span className="chip">{dias === 1 ? `${personalizado ? "1 dia" : "hoje"} · ${dataCurta(r.ate)}` : `${personalizado ? `${dias} dias` : `últimos ${dias} dias`} · ${dataCurta(r.de)} a ${dataCurta(r.ate)}`}</span>
            </p>
            <h1>
              {r.visitas > 0
                ? `${nome}, ${n(r.visitas)} pessoas abriram seus links e ${n(r.cliques)} foram ouvir.`
                : `${nome}, seus links ainda não tiveram visitas neste período.`}
            </h1>
            <p>
              {origemTop && r.visitas > 0
                ? `Taxa de conversão: ${porcento(taxa)} de quem abriu foi ouvir (${n(r.cliques)} de ${n(r.visitas)}). Quem mais trouxe gente foi ${nomeOrigem(origemTop.origem, nomesCampanhas)}.`
                : "Crie um link em Músicas e coloque na bio, nos stories ou nos anúncios: a INEZ descobre sozinha de onde cada pessoa veio."}
            </p>
          </div>
          <p style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
            <span className="chip">{n(r.meta.conversoes)} conversões nos anúncios, pelo Meta</span>
            <span className="chip">{n(r.cliques)} plays nos links da INEZ</span>
          </p>
        </section>
        <section className="cartao vidro" style={{ flex: "5 1 300px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="cabeca" style={{ marginBottom: 0 }}>
            <h2>
              Conteúdo que mais rendeu
              <small>no Instagram, por alcance, no período</small>
            </h2>
            <span className="chip chip--quente">em breve: Pergunte à Inez</span>
          </div>
          {r.ig.top ? (
            <a href={r.ig.top.link} target="_blank" rel="noopener" style={{ display: "flex", gap: 20, alignItems: "center", textDecoration: "none", flex: 1 }}>
              {r.ig.top.miniatura ? (
                <img src={r.ig.top.miniatura} alt="" width={132} height={132} style={{ borderRadius: 20, objectFit: "cover", flex: "0 0 132px", background: "var(--soft)" }} />
              ) : (
                <span aria-hidden="true" style={{ width: 132, height: 132, borderRadius: 20, background: "var(--soft)", flex: "0 0 132px" }} />
              )}
              <span style={{ minWidth: 0 }}>
                <span className="numero" style={{ fontSize: 30 }}>{compacto(r.ig.top.alcance)} <small>de alcance</small></span>
                <span className="rotulo" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", marginTop: 6 }}>
                  {r.ig.top.legenda || r.ig.top.formato}
                </span>
              </span>
            </a>
          ) : (
            <p className="rotulo" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <span>Conecte o Instagram para ver qual post puxou mais gente.</span>
              <Link className="pilula pilula--cheia" href="/painel/contas">
                conectar Instagram
              </Link>
            </p>
          )}
        </section>
      </div>

      <div className="linha">
        <Stat rotulo={`Investido em anúncios ${quando}`} valor={brl(r.meta.gasto)} chip={r.meta.lido_em ? undefined : "Meta não conectado"} delta={variacao(r.meta.gasto, antes?.meta.gasto, "neutro")} />
        <Stat rotulo={`Conversões ${quando}: o evento que cada campanha otimiza, pelo Meta`} valor={n(r.meta.conversoes)} delta={variacao(r.meta.conversoes, antes?.meta.conversoes)} />
        <Stat
          rotulo={`Custo médio por conversão (${curto})`}
          valor={Number.isFinite(custoConv) ? brl(custoConv) : "—"}
          quente={Number.isFinite(custoConv)}
          delta={variacao(custoConv, antes ? divisao(antes.meta.gasto, antes.meta.conversoes) : undefined, "menor-melhor")}
        />
        <Stat
          rotulo="De quem abriu o link, quantos foram ouvir"
          valor={porcento(taxa)}
          chip={`${n(r.cliques)} de ${n(r.visitas)}`}
          delta={antes && antes.visitas > 0 && r.visitas > 0 ? pontos(taxa, divisao(antes.cliques, antes.visitas)) : undefined}
        />
        <Stat
          rotulo="Seguidores no Instagram"
          valor={r.ig.seguidores != null ? n(r.ig.seguidores) : "—"}
          chip={r.ig.seguidores == null ? "Instagram não conectado" : seguidores?.tipo === "primeira" ? `primeira leitura em ${dataCurta(seguidores.desde)}: a variação aparece a partir do dia seguinte` : !seguidores ? "sem leitura para comparar" : undefined}
          delta={
            r.ig.seguidores == null || !seguidores || seguidores.tipo === "primeira"
              ? undefined
              : seguidores.tipo === "periodo"
                ? { texto: `${sinal(seguidores.ganho)} ${dias === 1 && !personalizado ? "desde ontem" : "no período"}`, tom: tomGanho(seguidores.ganho) }
                : { texto: `${sinal(seguidores.ganho)} desde ${dataCurta(seguidores.desde)}, quando a INEZ começou a ler`, tom: tomGanho(seguidores.ganho) }
          }
        />
      </div>

      {/* Nível 2 — manager, produtor e artista */}
      <div className="nivel">
        <b>2 · Manager</b>
        <span>o dia a dia, de onde veio e para onde foi</span>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Visitas, plays, conversões e investimento por dia
              <small>visitas e plays são dos links da INEZ, de qualquer origem. Conversões são só as que o Meta atribui a um anúncio, com o nome do evento contado. Cada grupo na sua escala; passe o mouse ou toque para ver os números do dia</small>
            </h2>
          </div>
          <GraficoHome rotulos={r.serie.map((d) => dataCurta(d.d))} dias={r.serie.map((d) => d.d)} serie={r.serie} links={seriesLinks} eventos={eventos} />
          {eventosErro ? (
            <p className="aviso aviso--ruim" style={{ marginTop: 16 }}>
              Só você (Dono) vê este aviso: o banco recusou uma leitura da Home. {eventosErro}
            </p>
          ) : null}
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Top conteúdos
              <small>os {posts.length > 1 ? `${posts.length} posts` : "posts"} do Instagram publicados {quando} com mais alcance, como o Instagram informa. Toque para abrir o post</small>
            </h2>
            <Link href="/painel/conteudo" className="pilula">
              ver conteúdo
            </Link>
          </div>
          {posts.length ? (
            <GaleriaPosts posts={posts} />
          ) : r.ig.seguidores != null ? (
            <p className="vazio">Nenhum post publicado {quando}. Escolha um período maior para ver os destaques.</p>
          ) : (
            <p className="vazio">
              Conecte o Instagram para ver os posts que mais renderam.{" "}
              <Link className="pilula pilula--cheia" href="/painel/contas" style={{ marginLeft: 8 }}>
                conectar Instagram
              </Link>
            </p>
          )}
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Criativos que mais renderam em anúncios
              <small>só mídia paga, {quando}. A ordem é pelo resultado de cada campanha: primeiro as conversões, depois alcance e cliques. Números como o Meta reporta</small>
            </h2>
          </div>
          {criativos.length ? <GaleriaCriativos criativos={criativos} /> : <p className="vazio">Nenhum anúncio com resultado {quando}.</p>}
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              De onde vieram
              <small>lido do próprio link: anúncio, bio, stories ou link copiado</small>
            </h2>
          </div>
          <Barras itens={r.origens.map((o) => ({ nome: nomeOrigem(o.origem, nomesCampanhas), n: o.visitas, extra: `${n(o.cliques)} plays` }))} />
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Para onde foram ouvir
              <small>plataforma escolhida no link</small>
            </h2>
          </div>
          <Barras itens={r.plataformas.map((p) => ({ nome: nomePlataforma(p.plataforma), n: p.n }))} />
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Músicas
              <small>visitas e plays de cada link no período</small>
            </h2>
            <Link href="/painel/musicas" className="pilula">
              ver todas
            </Link>
          </div>
          {r.links.length ? (
            <div className="tabela-rola">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Música</th>
                    <th className="num">Visitas</th>
                    <th className="num">Foram ouvir</th>
                    <th className="num">Taxa</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {r.links.slice(0, 8).map((l) => (
                    <tr key={l.id}>
                      <td>
                        <Link href={`/painel/musicas/${l.id}`}>{l.titulo}</Link>
                      </td>
                      <td className="num">{n(l.visitas)}</td>
                      <td className="num">{n(l.cliques)}</td>
                      <td className="num">{porcento(divisao(l.cliques, l.visitas))}</td>
                      <td>{l.no_ar ? <span className="chip">no ar</span> : <span className="chip mudo">fora do ar</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="vazio">
              Nenhum link ainda. <Link href="/painel/musicas/novo">Criar o primeiro</Link>
            </p>
          )}
        </section>
      </div>

      {/* Nível 3 — backoffice */}
      <div className="nivel">
        <b>3 · Backoffice</b>
        <span>anúncios como o Meta reporta, filtro e detector</span>
      </div>
      <div className="linha">
        <section className="cartao vidro" id="anuncios" style={{ flex: "1 1 100%", scrollMarginTop: 16 }}>
          <div className="cabeca cabeca--periodo">
            <h2>
              O que cada anúncio rendeu
              <small>
                por campanha, como o Meta atribui{anuncioPeriodo ? `, de ${dataCurta(anuncioPeriodo.de)} a ${dataCurta(anuncioPeriodo.ate)}` : ""}. Entram todos os anúncios com números no período, ativos ou pausados. Toque na campanha para abrir os anúncios e no
                título de uma coluna para ordenar. Resultado é o que cada campanha busca: conversão, alcance, cliques
              </small>
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start" }}>
              <nav className="periodo periodo--menor" aria-label="Período da tabela de anúncios">
                <Link href={naTabela({})} aria-current={!anuncioPeriodo ? "true" : undefined}>
                  igual à página
                </Link>
                {[1, 7, 28, 90].map((d) => (
                  <Link key={d} href={naTabela({ an: String(d) })} aria-current={anuncioPeriodo?.dias === d ? "true" : undefined}>
                    {d === 1 ? "hoje" : `${d} dias`}
                  </Link>
                ))}
              </nav>
              <details className="periodo-livre" open={Boolean(anuncioPeriodo && anuncioPeriodo.dias === null)}>
                <summary aria-current={anuncioPeriodo && anuncioPeriodo.dias === null ? "true" : undefined}>escolher datas</summary>
                <form action="/painel#anuncios" method="get">
                  {Object.entries(consulta).map(([k, v]) => (
                    <input key={k} type="hidden" name={k} value={v} />
                  ))}
                  <label>
                    <span>de</span>
                    <input type="date" name="an_de" required min={limite} max={hoje} defaultValue={anuncioPeriodo?.dias === null ? anuncioPeriodo.de : ""} />
                  </label>
                  <label>
                    <span>até</span>
                    <input type="date" name="an_ate" required min={limite} max={hoje} defaultValue={anuncioPeriodo?.dias === null ? anuncioPeriodo.ate : hoje} />
                  </label>
                  <button type="submit" className="pilula pilula--cheia">
                    ver
                  </button>
                </form>
              </details>
            </div>
          </div>
          {daTabela.length ? (
            <TabelaAnuncios anuncios={daTabela} extras={extras} campanhas={campanhas} />
          ) : anuncioPeriodo ? (
            <p className="vazio">Nenhum anúncio com números neste período.</p>
          ) : (
            <p className="vazio">
              Sem dados de anúncios.{" "}
              {PODE.operar(s.papel) ? (
                <Link className="pilula pilula--cheia" href="/painel/contas" style={{ marginLeft: 8 }}>
                  conectar o Meta Ads
                </Link>
              ) : (
                "A equipe conecta o Meta Ads em Contas."
              )}
            </p>
          )}
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Filtro de robôs
              <small>{r.filtro.ligado ? "ligado: só gente de verdade conta e vai para o Meta" : "desligado: tudo conta, o motivo fica anotado"}</small>
            </h2>
            {PODE.operar(s.papel) ? (
              <Link href="/painel/ajustes#filtro" className="pilula">
                ajustar
              </Link>
            ) : null}
          </div>
          <p className="numero">
            {n(r.barrados)} <small>acessos barrados {quando}</small>
          </p>
          <div style={{ marginTop: 18 }}>
            <Barras itens={Object.entries(r.motivos).map(([m, q]) => ({ nome: MOTIVO[m] ?? m, n: q }))} />
          </div>
        </section>
        <section className="cartao vidro" id="detector">
          <div className="cabeca">
            <h2>
              Detector de links
              <small>a INEZ abre os endereços das plataformas a cada 6 horas</small>
            </h2>
          </div>
          {fora.length ? (
            <p className="aviso aviso--ruim">{fora.length} link com problema na última checagem. Veja em Músicas.</p>
          ) : (
            <p className="aviso aviso--ok">Todos os links checados estão abrindo.</p>
          )}
        </section>
      </div>
    </>
  );
}

type Delta = { texto: string; tom: "bom" | "ruim" | "neutro" };

/** Variação contra o período anterior de mesmo tamanho. "menor-melhor": cair é bom (custo). "neutro": sem juízo (investimento). */
function variacao(atual: number, antes: number | undefined, modo: "maior-melhor" | "menor-melhor" | "neutro" = "maior-melhor"): Delta | undefined {
  if (antes === undefined || !Number.isFinite(atual) || !Number.isFinite(antes)) return undefined;
  if (antes === 0) return atual === 0 ? undefined : { texto: "sem dado no período anterior", tom: "neutro" };
  const p = (atual - antes) / antes;
  const subiu = p > 0.0005;
  const caiu = p < -0.0005;
  const tom = modo === "neutro" || (!subiu && !caiu) ? "neutro" : (modo === "maior-melhor" ? subiu : caiu) ? "bom" : "ruim";
  return { texto: `${subiu ? "↑" : caiu ? "↓" : "="} ${Math.abs(p * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs. período anterior`, tom };
}

/** Diferença em pontos percentuais entre duas taxas. */
function pontos(atual: number, antes: number): Delta | undefined {
  if (!Number.isFinite(atual) || !Number.isFinite(antes)) return undefined;
  const d = (atual - antes) * 100;
  return { texto: `${d > 0.05 ? "↑" : d < -0.05 ? "↓" : "="} ${Math.abs(d).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p. vs. período anterior`, tom: d > 0.05 ? "bom" : d < -0.05 ? "ruim" : "neutro" };
}

function Stat({ rotulo, valor, chip, quente, delta }: { rotulo: string; valor: string; chip?: string; quente?: boolean; delta?: Delta }) {
  return (
    <section className="cartao vidro stat">
      <p className="rotulo">{rotulo}</p>
      <div>
        <p className="numero" style={quente ? { color: "var(--hot)" } : undefined}>
          {valor}
        </p>
        <p style={{ margin: "12px 0 0", minHeight: 27, display: "flex", flexWrap: "wrap", gap: 6 }}>
          {delta ? (
            <span className="variacao" data-tom={delta.tom}>
              {delta.texto}
            </span>
          ) : null}
          {chip ? <span className="chip">{chip}</span> : null}
        </p>
      </div>
    </section>
  );
}
