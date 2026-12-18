"use client";

import { useEffect, useRef, useState } from "react";
import { brl, compacto, dataCurta, divisao, n, porcento } from "@/lib/formato";

export type PostTop = {
  midia_id: string;
  formato: string;
  legenda: string;
  link: string;
  miniatura_url: string | null;
  publicado_em: string | null;
  alcance: number | null;
  visualizacoes: number | null;
  curtidas: number | null;
  comentarios: number | null;
  salvos: number | null;
  compartilhamentos: number | null;
};
export type CriativoTop = {
  id: string;
  nome: string;
  campanha: string;
  estado: string;
  miniatura: string | null;
  link: string;
  gasto: number;
  impressoes: number;
  cliques: number;
  /** Número da coluna Resultados do Gerenciador e o nome do que foi contado (Ouvir, alcance...). */
  resultado: number;
  evento: string;
};

export const ESTADO_ANUNCIO: Record<string, string> = {
  ACTIVE: "ativo",
  PAUSED: "pausado",
  CAMPAIGN_PAUSED: "campanha pausada",
  ADSET_PAUSED: "conjunto pausado",
  ARCHIVED: "arquivado",
  DELETED: "apagado",
  IN_PROCESS: "em análise",
  PENDING_REVIEW: "em análise",
  WITH_ISSUES: "com problema",
  DISAPPROVED: "reprovado",
  PREAPPROVED: "aprovado, aguardando",
  PENDING_BILLING_INFO: "aguardando pagamento",
};

/** Miniatura que não quebra a tela: o endereço do Meta vence, e aí entra um fundo liso no lugar. */
export function Miniatura({ src, className }: { src: string | null | undefined; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // A imagem pode falhar antes de a página ficar interativa: confere de novo ao montar.
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFalhou(true);
  }, [src]);
  if (!src || falhou) return <span aria-hidden="true" className={className} data-vazia="" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className={className} onError={() => setFalhou(true)} />;
}

function Item({ posicao, miniatura, link, selo, seloAtivo, children }: { posicao: number; miniatura: string | null; link: string; selo?: string; seloAtivo?: boolean; children: React.ReactNode }) {
  const quadro = (
    <span className="galeria__quadro">
      <Miniatura src={miniatura} className="galeria__img" />
      <span className="galeria__posicao">{posicao}</span>
      {selo ? (
        <span className="galeria__selo" data-ativa={seloAtivo ? "" : undefined}>
          {selo}
        </span>
      ) : null}
    </span>
  );
  return (
    <li className="galeria__item">
      {link ? (
        <a href={link} target="_blank" rel="noopener" aria-label="Abrir no Instagram">
          {quadro}
        </a>
      ) : (
        quadro
      )}
      {children}
    </li>
  );
}

function Medidas({ itens }: { itens: [string, string][] }) {
  return (
    <dl className="galeria__medidas">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Os posts do Instagram publicados no período com mais alcance. */
export function GaleriaPosts({ posts }: { posts: PostTop[] }) {
  return (
    <ol className="galeria">
      {posts.map((p, i) => {
        const interacoes = (p.curtidas ?? 0) + (p.comentarios ?? 0) + (p.salvos ?? 0) + (p.compartilhamentos ?? 0);
        return (
          <Item key={p.midia_id} posicao={i + 1} miniatura={p.miniatura_url} link={p.link} selo={p.formato}>
            <p className="galeria__principal">
              <b>{p.alcance != null ? compacto(p.alcance) : "—"}</b> de alcance
            </p>
            <p className="galeria__titulo" title={p.legenda}>
              {p.publicado_em ? `${dataCurta(p.publicado_em)} · ` : ""}
              {p.legenda || "sem legenda"}
            </p>
            <Medidas
              itens={[
                ["curtidas", n(p.curtidas)],
                ["comentários", n(p.comentarios)],
                ["salvos", n(p.salvos)],
                ["envios", n(p.compartilhamentos)],
                ...(p.visualizacoes != null ? ([["visualizações", compacto(p.visualizacoes)]] as [string, string][]) : []),
                ["engajamento", p.alcance ? porcento(divisao(interacoes, p.alcance)) : "—"],
              ]}
            />
          </Item>
        );
      })}
    </ol>
  );
}

/** Os criativos de anúncio que mais renderam no período, com os índices que o Meta reporta. */
export function GaleriaCriativos({ criativos }: { criativos: CriativoTop[] }) {
  return (
    <ol className="galeria">
      {criativos.map((c, i) => {
        const porMil = c.evento === "alcance" || c.evento === "impressões";
        const custo = c.resultado > 0 ? (porMil ? `${brl((c.gasto / c.resultado) * 1000)} por mil` : brl(c.gasto / c.resultado)) : "—";
        return (
          <Item key={c.id} posicao={i + 1} miniatura={c.miniatura} link={c.link} selo={c.estado ? (ESTADO_ANUNCIO[c.estado] ?? c.estado.toLowerCase()) : undefined} seloAtivo={c.estado === "ACTIVE"}>
            <p className="galeria__principal">
              <b>{n(c.resultado)}</b> {c.evento || "resultados"}
            </p>
            <p className="galeria__titulo" title={`${c.nome} · ${c.campanha}`}>
              {c.nome || c.id}
            </p>
            <Medidas
              itens={[
                ["custo por resultado", custo],
                ["investido", brl(c.gasto)],
                ["taxa de cliques (CTR)", c.impressoes ? porcento(divisao(c.cliques, c.impressoes)) : "—"],
                ["custo por mil (CPM)", c.impressoes ? brl((c.gasto / c.impressoes) * 1000) : "—"],
              ]}
            />
          </Item>
        );
      })}
    </ol>
  );
}
