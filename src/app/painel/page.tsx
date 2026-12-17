import { sessaoComArtista } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { HomeView } from "@/components/telas/Home";
import type { ExtraAnuncio } from "@/components/TabelaAnuncios";
import type { SerieEventos, SerieLink } from "@/components/GraficoHome";

export const metadata = { title: "Home" };

const PERIODOS = [7, 28, 90];

/** Dia de hoje em São Paulo, menos N dias (AAAA-MM-DD). */
function diaSP(menos: number): string {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - menos);
  return d.toISOString().slice(0, 10);
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
/** Diferença em dias entre duas datas AAAA-MM-DD. */
const entre = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400_000);
const mais = (d: string, n: number) => {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

export default async function Home({ searchParams }: { searchParams: Promise<{ dias?: string; de?: string; ate?: string }> }) {
  const s = await sessaoComArtista();
  const q = await searchParams;
  const hoje = diaSP(0);
  const limite = diaSP(1095); // ~36 meses, o que o Meta guarda de anúncios
  // Período: 7, 28 ou 90 dias até hoje, ou de/até escolhidos (até ~36 meses atrás).
  let dias = PERIODOS.includes(Number(q.dias)) ? Number(q.dias) : 28;
  let ate = hoje;
  let personalizado: { de: string; ate: string } | null = null;
  if (q.de && q.ate && DIA.test(q.de) && DIA.test(q.ate)) {
    let de = q.de < limite ? limite : q.de;
    let fim = q.ate > hoje ? hoje : q.ate;
    if (de > fim) [de, fim] = [fim, de];
    dias = Math.min(1200, entre(de, fim) + 1);
    ate = fim;
    personalizado = { de, ate: fim };
  }
  const ateAnterior = mais(ate, -dias);
  const comAte = async <T,>(nome: string) => {
    // Antes da migração 0006, as funções não aceitam a data final: cai para os últimos N dias.
    const r = await s.supabase.rpc(nome, { a: s.atual.id, dias, ate });
    return r.error ? await s.supabase.rpc(nome, { a: s.atual.id, dias }) : r;
  };
  const [{ data, error }, anterior, { data: checagens }, { data: conexoes }, campanhasLidas, seriesLidas, eventosLidos] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias, ate }),
    // Mesmo tamanho de período, logo antes: serve para mostrar se cada número subiu ou caiu.
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias, ate: ateAnterior }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
    s.supabase.from("conexoes").select("rede, estado, externo_id").eq("artista_id", s.atual.id),
    // Todos os anúncios do período, com evento, resultado e estado da campanha (migração 0005/0006).
    comAte("painel_anuncios"),
    comAte("painel_serie_links"),
    s.supabase.rpc("painel_serie_eventos", { a: s.atual.id, dias, ate }),
  ]);
  if (error || !data) return <p className="aviso aviso--ruim">Não consegui ler os números agora. Tente de novo em instantes.</p>;

  // Sem a migração 0005, a tabela usa os 25 anúncios do resumo e mostra só as conversões.
  type Completo = Resumo["meta"]["anuncios"][number] & { campanha_id: string; estado: string; evento: string; resultado: number };
  const completos = (campanhasLidas.data as Completo[] | null) ?? null;
  const resumo = data as Resumo;
  const anuncios = completos ?? resumo.meta.anuncios;
  const extras: Record<string, ExtraAnuncio> = {};
  const campanhas: Record<string, { estado: string }> = {};
  // Nome de cada campanha pelo ID, para a origem "ig-<ID>" que o Meta põe no link virar o nome da campanha.
  const nomesCampanhas: Record<string, string> = {};
  const { data: todasCampanhas } = await s.supabase.from("meta_campanhas").select("campanha_id, nome").eq("artista_id", s.atual.id);
  for (const c of (todasCampanhas ?? []) as { campanha_id: string; nome: string }[]) if (c.nome) nomesCampanhas[c.campanha_id] = c.nome;
  for (const x of completos ?? []) {
    if ((x as { campanha?: string }).campanha) nomesCampanhas[x.campanha_id] ??= (x as { campanha?: string }).campanha!;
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
      nomesCampanhas={nomesCampanhas}
      seriesLinks={(seriesLidas.data as SerieLink[] | null) ?? []}
      eventos={(eventosLidos.data as SerieEventos | null) ?? null}
      personalizado={personalizado}
      limite={limite}
      hoje={hoje}
      caidas={caidas}
    />
  );
}
