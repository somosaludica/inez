import Link from "next/link";
import { PODE, type Papel } from "@/lib/sessao-tipos";
import { brl, compacto, dataCurta, dataHora, divisao, n, nomeOrigem, porcento, MOTIVO } from "@/lib/formato";
import { nomePlataforma } from "@/lib/plataformas";
import { Barras, Grafico } from "@/components/Grafico";
import type { Resumo } from "@/lib/resumo";
import { TabelaAnuncios, type ExtraAnuncio } from "@/components/TabelaAnuncios";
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
}) {
  const s = { papel };
  const taxa = divisao(r.cliques, r.visitas);
  const custoConv = divisao(r.meta.gasto, r.meta.conversoes);
  const origemTop = r.origens.find((o) => o.cliques > 0) ?? r.origens[0];
  const nome = nomeArtista;
  const ganho = r.ig.seguidores != null && r.ig.seguidores_antes != null ? r.ig.seguidores - r.ig.seguidores_antes : null;
  const fora = (checagens ?? []).filter((c: { ok: boolean }) => !c.ok);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <nav className="periodo" aria-label="Período">
            {[7, 28, 90].map((d) => (
              <Link key={d} href={d === 28 ? "/painel" : `/painel?dias=${d}`} aria-current={!personalizado && d === dias ? "true" : undefined}>
                {d} dias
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
              <span className="chip">{personalizado ? `${dias} dias` : `últimos ${dias} dias`} · {dataCurta(r.de)} a {dataCurta(r.ate)}</span>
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
        <Stat rotulo={personalizado ? "Investido em anúncios no período" : `Investido em anúncios nos últimos ${dias} dias`} valor={brl(r.meta.gasto)} chip={r.meta.lido_em ? undefined : "Meta não conectado"} delta={variacao(r.meta.gasto, antes?.meta.gasto, "neutro")} />
        <Stat rotulo={`Conversões ${personalizado ? "no período" : `nos últimos ${dias} dias`}: o evento que cada campanha otimiza, pelo Meta`} valor={n(r.meta.conversoes)} delta={variacao(r.meta.conversoes, antes?.meta.conversoes)} />
        <Stat
          rotulo={`Custo médio por conversão (${personalizado ? "período" : `${dias} dias`})`}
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
          chip={ganho != null ? undefined : r.ig.seguidores != null ? "sem leitura anterior para comparar" : "Instagram não conectado"}
          delta={ganho != null ? { texto: `${ganho >= 0 ? "+" : ""}${n(ganho)} no período`, tom: ganho > 0 ? "bom" : ganho < 0 ? "ruim" : "neutro" } : undefined}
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
              <small>visitas e plays dos links, conversões que o Meta atribui aos anúncios e investimento, cada grupo na sua escala. Passe o mouse ou toque para ver os números do dia</small>
            </h2>
          </div>
          <GraficoHome rotulos={r.serie.map((d) => dataCurta(d.d))} dias={r.serie.map((d) => d.d)} serie={r.serie} links={seriesLinks} eventos={eventos} />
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
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              O que cada anúncio rendeu
              <small>por campanha, como o Meta atribui. Toque na campanha para abrir os anúncios e no título de uma coluna para ordenar. Resultado é o que cada campanha busca: conversão, alcance, cliques</small>
            </h2>
          </div>
          {(anuncios ?? r.meta.anuncios).length ? (
            <TabelaAnuncios anuncios={anuncios ?? r.meta.anuncios} extras={extras} campanhas={campanhas} />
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
            {n(r.barrados)} <small>acessos barrados em {dias} dias</small>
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
