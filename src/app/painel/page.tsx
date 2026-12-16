import { sessaoComArtista } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { HomeView } from "@/components/telas/Home";
import type { ExtraAnuncio } from "@/components/TabelaAnuncios";
import type { SerieLink } from "@/components/GraficoHome";

export const metadata = { title: "Home" };

const PERIODOS = [7, 28, 90];

/** Dia de hoje em São Paulo, menos N dias (AAAA-MM-DD). */
function diaSP(menos: number): string {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - menos);
  return d.toISOString().slice(0, 10);
}

export default async function Home({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const s = await sessaoComArtista();
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.includes(pedido) ? pedido : 28;
  const desde = diaSP(dias - 1);
  const [{ data, error }, anterior, { data: checagens }, { data: conexoes }, campanhasLidas, seriesLidas] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias }),
    // Mesmo tamanho de período, logo antes: serve para mostrar se cada número subiu ou caiu.
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias, ate: diaSP(dias) }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
    s.supabase.from("conexoes").select("rede, estado, externo_id").eq("artista_id", s.atual.id),
    // Todos os anúncios do período, com evento, resultado e estado da campanha (função da migração 0005).
    s.supabase.rpc("painel_anuncios", { a: s.atual.id, dias }),
    s.supabase.rpc("painel_serie_links", { a: s.atual.id, dias }),
  ]);
  if (error || !data) return <p className="aviso aviso--ruim">Não consegui ler os números agora. Tente de novo em instantes.</p>;

  // Sem a migração 0005, a tabela usa os 25 anúncios do resumo e mostra só as conversões.
  type Completo = Resumo["meta"]["anuncios"][number] & { campanha_id: string; estado: string; evento: string; resultado: number };
  const completos = (campanhasLidas.data as Completo[] | null) ?? null;
  const resumo = data as Resumo;
  const anuncios = completos ?? resumo.meta.anuncios;
  const extras: Record<string, ExtraAnuncio> = {};
  const campanhas: Record<string, { estado: string }> = {};
  for (const x of completos ?? []) {
    extras[x.id] = { evento: x.evento, resultado: Number(x.resultado) || 0, campanhaId: x.campanha_id };
    if (x.estado) campanhas[x.campanha_id] = { estado: x.estado };
  }
  const caidas = (conexoes ?? []).filter((c) => c.externo_id && (c.estado === "erro" || c.estado === "expirada")).map((c) => c.rede as string);

  return (
    <HomeView
      r={resumo}
      anuncios={anuncios.map((x) => ({ ...x, gasto: Number(x.gasto), impressoes: Number(x.impressoes), cliques: Number(x.cliques), conversoes: Number(x.conversoes) }))}
      antes={(anterior.data as Resumo | null) ?? null}
      checagens={checagens ?? []}
      papel={s.papel}
      nome={s.atual.chamar_como || s.atual.nome}
      dias={dias}
      extras={extras}
      campanhas={campanhas}
      seriesLinks={(seriesLidas.data as SerieLink[] | null) ?? []}
      caidas={caidas}
    />
  );
}
