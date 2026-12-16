import Link from "next/link";
import "@/app/painel.css";
import "@/app/bem-vindo/bem-vindo.css";
import { brl, n, nomeOrigem } from "@/lib/formato";
import type { Resumo } from "@/lib/resumo";

/* Esfera: 340 pontos numa espiral de Fibonacci (sempre os mesmos, sem sorteio a cada visita). */
function pontos() {
  let semente = 3;
  const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  const N = 340;
  return Array.from({ length: N }, (_, k) => {
    let y = 1 - (2 * (k + 0.5)) / N;
    y = Math.sign(y) * Math.abs(y) ** 0.8;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const th = k * 2.399963 + (rnd() - 0.5) * 0.4;
    const j = 0.94 + rnd() * 0.1;
    const x = rr * Math.cos(th) * j;
    const z = rr * Math.sin(th) * j;
    const s = [2, 2, 3, 3, 4][Math.floor(rnd() * 5)];
    const pisca = k % 3 === 0 ? `bv-tw ${(2.2 + rnd() * 2.8).toFixed(1)}s ease-in-out ${(-rnd() * 5).toFixed(1)}s infinite` : undefined;
    return {
      width: s,
      height: s,
      opacity: +(0.22 + (0.78 * (z + 1)) / 2).toFixed(2),
      transform: `translate3d(calc(var(--r)*${x.toFixed(3)}),calc(var(--r)*${(y * j).toFixed(3)}),calc(var(--r)*${z.toFixed(3)}))`,
      background: k % 23 === 0 ? "#f3901f" : undefined,
      animation: pisca,
    };
  });
}
const PONTOS = pontos();
const ONDA = Array.from({ length: 64 }, (_, k) => ({ h: 20 + ((k * 37) % 78), d: (1.2 + (k % 5) * 0.22).toFixed(2), a: (-k * 0.09).toFixed(2), vinho: k % 11 === 4 }));

function saudacao() {
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

const inteiro = (t: string) => (t.length <= 28 ? t.replace(/ /g, "\u00a0") : t);

/** Três frases montadas dos números reais (modelos fixos, sem IA). Só entra frase com dado de verdade. */
function insights(r: Resumo): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const hoje = r.serie[r.serie.length - 1];
  const melhor = Math.max(...r.serie.map((d) => d.cliques));
  const topLink = r.links[0];
  if (hoje && hoje.cliques > 0) {
    out.push(
      <>
        <strong>{n(hoje.cliques)} {hoje.cliques === 1 ? "pessoa foi" : "pessoas foram"} ouvir</strong> suas músicas hoje.
        {hoje.cliques === melhor ? " É o melhor dia dos últimos 28." : ""}
      </>,
    );
  } else if (r.cliques > 0) {
    out.push(
      <>
        Nos últimos 28 dias, <strong>{n(r.cliques)} pessoas foram ouvir</strong> pelos seus links{topLink ? <>, a maioria em {topLink.titulo}</> : null}.
      </>,
    );
  }
  const origem = r.origens.find((o) => o.visitas > 0);
  if (origem && r.visitas > 0) {
    out.push(
      <>
        <strong>{Math.round((origem.visitas / r.visitas) * 100)}% das visitas</strong> chegaram por {nomeOrigem(origem.origem)}.
      </>,
    );
  }
  const ads = r.meta.anuncios.filter((a) => a.conversoes > 0 && a.gasto > 0).map((a) => ({ ...a, cpa: a.gasto / a.conversoes }));
  if (ads.length >= 2) {
    const [b, w] = [ads.reduce((x, y) => (y.cpa < x.cpa ? y : x)), ads.reduce((x, y) => (y.cpa > x.cpa ? y : x))];
    const vezes = w.cpa / b.cpa;
    out.push(
      <>
        O anúncio {inteiro(b.nome || b.id)} traz cada conversão por <strong>{brl(b.cpa)}</strong>.{" "}
        {vezes >= 1.5 ? <>O {inteiro(w.nome || w.id)} custa {vezes >= 2 ? "mais que o dobro" : `${vezes.toFixed(1).replace(".", ",")} vezes mais`}.</> : "Os outros estão perto disso."}
      </>,
    );
  } else if (r.meta.conversoes > 0) {
    out.push(
      <>
        O Meta contou <strong>{n(r.meta.conversoes)} conversões</strong> em 28 dias, por <strong>{brl(r.meta.gasto / r.meta.conversoes)}</strong> cada.
      </>,
    );
  } else if (r.fas > 0) {
    out.push(
      <>
        <strong>{n(r.fas)} {r.fas === 1 ? "fã deixou" : "fãs deixaram"} o contato</strong> para receber novidades.
      </>,
    );
  }
  return out.slice(0, 3);
}

export function BemVindoView({ nome, r, problemas }: { nome: string; r: Resumo | null; problemas: number }) {
  const frases = r ? insights(r) : [];
  const dia = new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).replace(/\./g, "").replace(",", "");

  return (
    <div className="bv">
      <header className="bv__topo">
        <p className="bv__marca" style={{ margin: 0 }}>
          <i aria-hidden="true" />
          <b>INEZ</b>
          <small>powered by lúdica.</small>
        </p>
        <p className={`bv__status ${problemas ? "bv__status--ruim" : ""}`}>
          <i aria-hidden="true" />
          {dia} · {problemas ? `${problemas} link com problema` : "todos os links no ar"}
        </p>
      </header>
      <main className="bv__meio">
        <div className="bv__texto">
          <p className="bv__selo">INEZ · ONLINE</p>
          <h1>
            {saudacao()}
            {nome ? `, ${nome}` : ""}.
          </h1>
          <p className="bv__lead">
            {frases.length
              ? `Enquanto você fazia música, eu fiquei de olho nos números. ${frases.length === 1 ? "Uma coisa" : frases.length === 2 ? "Duas coisas" : "Três coisas"} que você vai querer saber:`
              : "Assim que seus links começarem a rodar, eu conto aqui o que vale a pena saber."}
          </p>
          {frases.map((f, k) => (
            <div key={k} className="bv__item" style={{ animationDelay: `${1.5 + k * 0.3}s` }}>
              <span>0{k + 1}</span>
              <p>{f}</p>
            </div>
          ))}
          <div className="bv__acoes">
            <Link href="/painel" className="bv__entrar">
              Entrar no painel
              <svg aria-hidden="true" width="22" height="14" viewBox="0 0 22 14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M0 7h20M14 1l6 6-6 6" />
              </svg>
            </Link>
            <span className="bv__depois">Pergunte à Inez: em breve</span>
          </div>
        </div>
        <div className="bv__esfera-caixa" aria-hidden="true">
          <div className="bv__esfera">
            <div className="bv__pontos">
              {PONTOS.map((p, k) => (
                <i key={k} style={p} />
              ))}
            </div>
            <span className="bv__brilho" />
            <div className="bv__orbita">
              <img src="/orbita-ludica.svg" alt="" width={672} height={190} />
            </div>
          </div>
        </div>
      </main>
      <div className="bv__onda" aria-hidden="true">
        {ONDA.map((o, k) => (
          <i key={k} style={{ height: `${o.h}%`, animationDuration: `${o.d}s`, animationDelay: `${o.a}s`, background: o.vinho ? "#7b1418" : undefined }} />
        ))}
      </div>
    </div>
  );
}
