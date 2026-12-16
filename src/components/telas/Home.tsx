import Link from "next/link";
import { PODE, type Papel } from "@/lib/sessao-tipos";
import { brl, compacto, dataCurta, dataHora, divisao, n, nomeOrigem, porcento, MOTIVO } from "@/lib/formato";
import { nomePlataforma } from "@/lib/plataformas";
import { Barras, Grafico } from "@/components/Grafico";
import type { Resumo } from "@/lib/resumo";
import { TabelaAnuncios } from "@/components/TabelaAnuncios";

export function HomeView({ r, checagens, papel, nome: nomeArtista, dias = 28, eventos = {}, caidas = [] }: { r: Resumo; checagens: { ok: boolean }[]; papel: Papel; nome: string; dias?: number; eventos?: Record<string, string>; caidas?: string[] }) {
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
        <nav className="periodo" aria-label="Período">
          {[7, 28, 90].map((d) => (
            <Link key={d} href={d === 28 ? "/painel" : `/painel?dias=${d}`} aria-current={d === dias ? "true" : undefined}>
              {d} dias
            </Link>
          ))}
        </nav>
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
              <span className="chip">últimos {dias} dias · {dataCurta(r.de)} a {dataCurta(r.ate)}</span>
            </p>
            <h1>
              {r.visitas > 0
                ? `${nome}, ${n(r.visitas)} pessoas abriram seus links e ${n(r.cliques)} foram ouvir.`
                : `${nome}, seus links ainda não tiveram visitas neste período.`}
            </h1>
            <p>
              {origemTop && r.visitas > 0
                ? `Taxa de conversão: ${porcento(taxa)} de quem abriu foi ouvir (${n(r.cliques)} de ${n(r.visitas)}). Quem mais trouxe gente foi ${nomeOrigem(origemTop.origem)}.`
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
        <Stat rotulo="Investido em anúncios neste mês" valor={brl(r.meta.gasto_mes)} chip={r.meta.lido_em ? `lido do Meta ${dataHora(r.meta.lido_em)}` : "Meta não conectado"} />
        <Stat rotulo={`Conversões nos últimos ${dias} dias: o evento que cada campanha otimiza, pelo Meta`} valor={n(r.meta.conversoes)} />
        <Stat rotulo={`Custo médio por conversão (${dias} dias)`} valor={Number.isFinite(custoConv) ? brl(custoConv) : "—"} quente={Number.isFinite(custoConv)} />
        <Stat rotulo="De quem abriu o link, quantos foram ouvir" valor={porcento(taxa)} chip={`${n(r.cliques)} de ${n(r.visitas)}`} />
        <Stat rotulo="Seguidores no Instagram" valor={r.ig.seguidores != null ? n(r.ig.seguidores) : "—"} chip={ganho != null ? `${ganho >= 0 ? "+" : ""}${n(ganho)} no período` : r.ig.seguidores != null ? "primeira leitura: a variação aparece amanhã" : "Instagram não conectado"} />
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
              Visitas, plays e investimento por dia
              <small>visitas e plays na mesma escala; investimento na escala dele. Passe o mouse ou toque para ver os números do dia</small>
            </h2>
          </div>
          <Grafico
            rotulos={r.serie.map((d) => dataCurta(d.d))}
            series={[
              { nome: "visitas", cor: "var(--text)", valores: r.serie.map((d) => d.visitas) },
              { nome: "foram ouvir", cor: "#f3901f", valores: r.serie.map((d) => d.cliques) },
              { nome: "investido", cor: "#c2353b", valores: r.serie.map((d) => Number(d.gasto)), formato: "brl", eixo: "b" },
            ]}
          />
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
          <Barras itens={r.origens.map((o) => ({ nome: nomeOrigem(o.origem), n: o.visitas, extra: `${n(o.cliques)} plays` }))} />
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
              <small>por campanha, como o Meta atribui. Toque na campanha para abrir os anúncios; a conversão é o evento que ela otimiza</small>
            </h2>
          </div>
          {r.meta.anuncios.length ? (
            <TabelaAnuncios anuncios={r.meta.anuncios} eventos={eventos} />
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

function Stat({ rotulo, valor, chip, quente }: { rotulo: string; valor: string; chip?: string; quente?: boolean }) {
  return (
    <section className="cartao vidro stat">
      <p className="rotulo">{rotulo}</p>
      <div>
        <p className="numero" style={quente ? { color: "var(--hot)" } : undefined}>
          {valor}
        </p>
        <p style={{ margin: "12px 0 0", minHeight: 27 }}>{chip ? <span className="chip">{chip}</span> : null}</p>
      </div>
    </section>
  );
}
