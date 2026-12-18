import { sessaoComArtista } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { HomeView } from "@/components/telas/Home";
import type { ExtraAnuncio } from "@/components/TabelaAnuncios";
import type { SerieEventos, SerieLink } from "@/components/GraficoHome";
import { variacaoSeguidores, type LeituraSeguidores } from "@/lib/home";
import type { PostTop } from "@/components/Galerias";

export const metadata = { title: "Home" };

// 1 = hoje.
const PERIODOS = [1, 7, 28, 90];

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

export default async function Home({ searchParams }: { searchParams: Promise<{ dias?: string; de?: string; ate?: string; an?: string; an_de?: string; an_ate?: string }> }) {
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
  const ini = mais(ate, -(dias - 1));
  // A tabela de anúncios pode ter o seu próprio período (an=1|7|28|90 ou an_de/an_ate), sem mexer no resto da página.
  let anDias = dias;
  let anAte = ate;
  let anuncioPeriodo: { dias: number | null; de: string; ate: string } | null = null;
  if (q.an_de && q.an_ate && DIA.test(q.an_de) && DIA.test(q.an_ate)) {
    let de = q.an_de < limite ? limite : q.an_de;
    let fim = q.an_ate > hoje ? hoje : q.an_ate;
    if (de > fim) [de, fim] = [fim, de];
    anDias = Math.min(1200, entre(de, fim) + 1);
    anAte = fim;
    anuncioPeriodo = { dias: null, de, ate: fim };
  } else if (PERIODOS.includes(Number(q.an))) {
    anDias = Number(q.an);
    anAte = hoje;
    anuncioPeriodo = { dias: anDias, de: mais(hoje, -(anDias - 1)), ate: hoje };
  }
  const comAte = async (nome: string, d = dias, fim = ate) => {
    // Antes da migração 0006, as funções não aceitam a data final: cai para os últimos N dias.
    const r = await s.supabase.rpc(nome, { a: s.atual.id, dias: d, ate: fim });
    return r.error ? await s.supabase.rpc(nome, { a: s.atual.id, dias: d }) : r;
  };
  const [{ data, error }, anterior, { data: checagens }, { data: conexoes }, campanhasLidas, seriesLidas, eventosLidos, tabelaLida, { data: leituras }, { data: postsLidos }, criativosLidos] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias, ate }),
    // Mesmo tamanho de período, logo antes: serve para mostrar se cada número subiu ou caiu.
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias, ate: ateAnterior }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
    s.supabase.from("conexoes").select("rede, estado, externo_id").eq("artista_id", s.atual.id),
    // Todos os anúncios do período, com evento, resultado e estado da campanha (migração 0005/0006).
    comAte("painel_anuncios"),
    comAte("painel_serie_links"),
    s.supabase.rpc("painel_serie_eventos", { a: s.atual.id, dias, ate }),
    anuncioPeriodo ? comAte("painel_anuncios", anDias, anAte) : Promise.resolve(null),
    // Seguidores dia a dia, para achar a base de comparação (a última leitura de antes do período ou a primeira que existir).
    s.supabase.from("ig_conta_dia").select("data, seguidores").eq("artista_id", s.atual.id).lte("data", ate).order("data", { ascending: false }).limit(1300),
    // Os 10 posts publicados no período com mais alcance. O Brasil não tem horário de verão: -03:00 o ano todo.
    s.supabase
      .from("ig_posts")
      .select("midia_id, formato, legenda, link, miniatura_url, publicado_em, alcance, visualizacoes, curtidas, comentarios, salvos, compartilhamentos")
      .eq("artista_id", s.atual.id)
      .gte("publicado_em", `${ini}T00:00:00-03:00`)
      .lt("publicado_em", `${mais(ate, 1)}T00:00:00-03:00`)
      .order("alcance", { ascending: false, nullsFirst: false })
      .limit(10),
    // Estado e miniatura de cada anúncio (migração 0007; sem ela, a tela segue sem miniatura).
    s.supabase.from("meta_anuncios").select("anuncio_id, estado, miniatura_url, link").eq("artista_id", s.atual.id).limit(5000),
  ]);
  if (error || !data) return <p className="aviso aviso--ruim">Não consegui ler os números agora. Tente de novo em instantes.</p>;

  // Sem a migração 0005, a tabela usa os 25 anúncios do resumo e mostra só as conversões.
  type Completo = Resumo["meta"]["anuncios"][number] & { campanha_id: string; estado: string; evento: string; resultado: number };
  const completos = (campanhasLidas.data as Completo[] | null) ?? null;
  const resumo = data as Resumo;
  const anuncios = completos ?? resumo.meta.anuncios;
  const daTabela = ((tabelaLida?.data as Completo[] | null) ?? null) || null;
  const extras: Record<string, ExtraAnuncio> = {};
  const criativos = new Map(((criativosLidos.data ?? []) as { anuncio_id: string; estado: string; miniatura_url: string | null; link: string }[]).map((x) => [x.anuncio_id, x]));
  const campanhas: Record<string, { estado: string }> = {};
  // Nome de cada campanha pelo ID, para a origem "ig-<ID>" que o Meta põe no link virar o nome da campanha.
  const nomesCampanhas: Record<string, string> = {};
  const { data: todasCampanhas } = await s.supabase.from("meta_campanhas").select("campanha_id, nome").eq("artista_id", s.atual.id);
  for (const c of (todasCampanhas ?? []) as { campanha_id: string; nome: string }[]) if (c.nome) nomesCampanhas[c.campanha_id] = c.nome;
  for (const x of [...(completos ?? []), ...(daTabela ?? [])]) {
    if ((x as { campanha?: string }).campanha) nomesCampanhas[x.campanha_id] ??= (x as { campanha?: string }).campanha!;
    const cr = criativos.get(x.id);
    // "resultado" aqui é o do período da página; a tabela com período próprio recebe os números dela em anunciosTabela.
    extras[x.id] ??= { evento: x.evento, resultado: Number(x.resultado) || 0, campanhaId: x.campanha_id, estado: cr?.estado ?? "", miniatura: cr?.miniatura_url ?? null, link: cr?.link ?? "" };
    if (x.estado) campanhas[x.campanha_id] = { estado: x.estado };
  }
  const caidas = (conexoes ?? []).filter((c) => c.externo_id && (c.estado === "erro" || c.estado === "expirada")).map((c) => c.rede as string);

  const numeros = <T extends { gasto: number; impressoes: number; cliques: number; conversoes: number }>(x: T) => ({ ...x, gasto: Number(x.gasto), impressoes: Number(x.impressoes), cliques: Number(x.cliques), conversoes: Number(x.conversoes) });
  const consulta: Record<string, string> = personalizado ? { de: personalizado.de, ate: personalizado.ate } : dias !== 28 ? { dias: String(dias) } : {};

  return (
    <HomeView
      r={resumo}
      anuncios={anuncios.map(numeros)}
      anunciosTabela={daTabela ? daTabela.map((x) => ({ ...numeros(x), resultado: Number(x.resultado) || 0, evento: x.evento })) : null}
      anuncioPeriodo={anuncioPeriodo}
      consulta={consulta}
      seguidores={variacaoSeguidores((leituras ?? []) as LeituraSeguidores[], ini, ate)}
      posts={(postsLidos ?? []) as PostTop[]}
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
      eventosErro={s.papel === "dono" ? [eventosLidos.error?.message, criativosLidos.error?.message].filter(Boolean).join(" · ") : ""}
      personalizado={personalizado}
      limite={limite}
      hoje={hoje}
      caidas={caidas}
    />
  );
}
