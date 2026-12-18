import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ErroMeta, graph, todas } from "./graph";
import { resultadoDoAnuncio, type Conjunto, type ResultadoMeta } from "./conversoes";

/**
 * Leitura dos dados do Meta para o banco (cron a cada 3 horas e botão "ler agora").
 * - Anúncios: insights por anúncio e por dia, como o Meta reporta. Entra no artista o anúncio cujo
 *   conjunto otimiza para o pixel dele; se a conta de anúncios é só daquele artista, entra tudo.
 * - Instagram: seguidores do dia, posts recentes com alcance, e gênero/idade dos seguidores.
 */

type Conexao = { id: string; artista_id: string; rede: string; externo_id: string; token_id: string | null };

const hojeSP = () => new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })).toISOString().slice(0, 10);
const diasAtras = (d: number) => {
  const x = new Date(hojeSP() + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() - d);
  return x.toISOString().slice(0, 10);
};

async function tokenDe(admin: SupabaseClient, c: Conexao): Promise<string | null> {
  if (!c.token_id) return null;
  const { data } = await admin.from("tokens_externos").select("token").eq("id", c.token_id).maybeSingle();
  return data?.token ?? null;
}

async function marcar(admin: SupabaseClient, c: Conexao, erro: unknown) {
  if (!erro) {
    await admin.from("conexoes").update({ estado: "conectada", erro: "", ultima_leitura: new Date().toISOString() }).eq("id", c.id);
    return;
  }
  const e = erro instanceof ErroMeta ? erro : new ErroMeta(erro instanceof Error ? erro.message : "erro");
  await admin.from("conexoes").update({ estado: e.expirado ? "expirada" : "erro", erro: e.message.slice(0, 300) }).eq("id", c.id);
}

/** Resumo da última leitura de anúncios: quais eventos foram contados como conversão. */
let ultimoResumo = "";

export async function lerAnuncios(admin: SupabaseClient, c: Conexao, dias = 30, janela?: { desde: string; ate: string }): Promise<number> {
  const desde = janela?.desde ?? diasAtras(dias - 1);
  const ate = janela?.ate ?? hojeSP();
  const token = await tokenDe(admin, c);
  if (!token) throw new ErroMeta("sem acesso guardado", 190, true);
  const { data: art } = await admin.from("artistas").select("pixel_id").eq("id", c.artista_id).single();
  const { count: outros } = await admin.from("conexoes").select("id", { count: "exact", head: true }).eq("rede", "meta_ads").eq("externo_id", c.externo_id).neq("artista_id", c.artista_id);

  const conjuntos = await todas<{ id: string } & Conjunto>(`${c.externo_id}/adsets`, token, { fields: "id,promoted_object,optimization_goal", limit: "500" });
  const conjuntoDe = new Map(conjuntos.map((x) => [x.id, x]));
  const doPixel = new Set(conjuntos.filter((s) => art?.pixel_id && s.promoted_object?.pixel_id === art.pixel_id).map((s) => s.id));
  // Conta de anúncios usada só por este artista: entra tudo (conversão, alcance, engajamento...).
  // Conta dividida entre artistas: entra só o que otimiza para o pixel deste artista.
  const pegarTudo = !outros;

  type Acao = { action_type: string; value: string };
  type Linha = { date_start: string; ad_id: string; ad_name: string; adset_id: string; campaign_id: string; campaign_name: string; spend: string; impressions: string; reach: string; clicks: string; actions?: Acao[]; conversions?: Acao[]; results?: ResultadoMeta[] };
  const base = "ad_id,ad_name,adset_id,campaign_id,campaign_name,spend,impressions,reach,clicks,actions";
  const ler = (extras: string) =>
    todas<Linha>(`${c.externo_id}/insights`, token, {
      level: "ad",
      time_increment: "1",
      time_range: JSON.stringify({ since: desde, until: ate }),
      // Mesma janela de atribuição que o Gerenciador de Anúncios usa em cada conjunto.
      use_unified_attribution_setting: "true",
      fields: base + extras,
      limit: "500",
    });
  // "results" é a coluna Resultados do Gerenciador. Se a versão da API recusar o campo, lê sem ele e acha o evento pelo conjunto.
  let linhas: Linha[];
  try {
    linhas = await ler(",conversions,results");
  } catch (e) {
    if (e instanceof ErroMeta && e.expirado) throw e;
    try {
      linhas = await ler(",conversions");
    } catch (e2) {
      if (e2 instanceof ErroMeta && e2.expirado) throw e2;
      linhas = await ler("");
    }
  }
  const doArtista = linhas.filter((l) => pegarTudo || doPixel.has(l.adset_id));
  const eventos = new Map<string, number>();
  const registros = doArtista.map((l) => {
    const res = resultadoDoAnuncio(l, conjuntoDe.get(l.adset_id));
    if (res.valor) eventos.set(res.evento, (eventos.get(res.evento) ?? 0) + res.valor);
    return {
    artista_id: c.artista_id,
    data: l.date_start,
    conta_anuncios: c.externo_id,
    campanha_id: l.campaign_id ?? "",
    campanha_nome: l.campaign_name ?? "",
    conjunto_id: l.adset_id ?? "",
    anuncio_id: l.ad_id,
    anuncio_nome: l.ad_name ?? "",
    gasto: Number(l.spend) || 0,
    impressoes: Number(l.impressions) || 0,
    alcance: Number(l.reach) || 0,
    cliques: Number(l.clicks) || 0,
    conversoes: res.valor,
    // Guarda também o que foi contado como resultado e de qual evento, para conferência.
    evento: res.evento,
    resultado: res.resultado,
    acoes: [...(l.actions ?? []), { action_type: "inez.resultado", value: String(res.valor), evento: res.evento }],
    lido_em: new Date().toISOString(),
    };
  });
  ultimoResumo = [...eventos.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([e, v]) => `${e.split(".").pop()}: ${Math.round(v)}`).join(", ");
  // Reescreve a janela lida: o Meta corrige números dos últimos dias.
  await admin.from("meta_anuncios_dia").delete().eq("artista_id", c.artista_id).eq("conta_anuncios", c.externo_id).gte("data", desde).lte("data", ate);
  for (let i = 0; i < registros.length; i += 500) {
    const lote = registros.slice(i, i + 500);
    let { error } = await admin.from("meta_anuncios_dia").upsert(lote);
    // Banco ainda sem as colunas novas (migrações 0004/0005 não rodadas): grava sem elas.
    if (error && /resultado/.test(error.message)) ({ error } = await admin.from("meta_anuncios_dia").upsert(lote.map(({ resultado: _r, ...resto }) => resto)));
    if (error && /evento/.test(error.message)) ({ error } = await admin.from("meta_anuncios_dia").upsert(lote.map(({ evento: _e, resultado: _r, ...resto }) => resto)));
    if (error) throw new ErroMeta(error.message);
  }
  // Estado e objetivo das campanhas (ativa, pausada...). Tabela da migração 0005; sem ela, segue sem o estado.
  try {
    const campanhas = await todas<{ id: string; name?: string; effective_status?: string; objective?: string }>(`${c.externo_id}/campaigns`, token, { fields: "id,name,effective_status,objective", limit: "500" });
    const usadas = new Set(registros.map((x) => x.campanha_id));
    const linhasC = campanhas.filter((x) => usadas.has(x.id)).map((x) => ({ artista_id: c.artista_id, campanha_id: x.id, nome: x.name ?? "", estado: x.effective_status ?? "", objetivo: x.objective ?? "", lido_em: new Date().toISOString() }));
    if (linhasC.length) await admin.from("meta_campanhas").upsert(linhasC);
  } catch {
    /* o estado da campanha é complemento: não derruba a leitura dos números */
  }
  // Estado e miniatura de cada anúncio (migração 0007). Só na leitura normal: a lista traz todos os anúncios da conta de uma vez.
  if (!janela) {
    try {
      await lerCriativos(admin, c, token, pegarTudo ? null : doPixel);
    } catch {
      /* miniatura e estado do anúncio são complemento: não derrubam a leitura dos números */
    }
  }
  return registros.length;
}

type Criativo = { thumbnail_url?: string; image_url?: string; instagram_permalink_url?: string; object_type?: string };
type AnuncioMeta = { id: string; name?: string; effective_status?: string; adset_id?: string; creative?: Criativo; adcreatives?: { data?: Criativo[] } };

/** Lista os anúncios da conta com estado e miniatura do criativo. "so": conjuntos do artista, quando a conta é dividida. */
async function lerCriativos(admin: SupabaseClient, c: Conexao, token: string, so: Set<string> | null): Promise<number> {
  const campos = "thumbnail_url,image_url,instagram_permalink_url,object_type";
  let ads: AnuncioMeta[];
  try {
    // Miniatura em 480px (o padrão do Meta é 64px, pequeno demais para a galeria).
    ads = await todas<AnuncioMeta>(`${c.externo_id}/ads`, token, { fields: `id,name,effective_status,adset_id,adcreatives.thumbnail_width(480).thumbnail_height(480){${campos}}`, limit: "100" }, 30);
  } catch (e) {
    if (e instanceof ErroMeta && e.expirado) throw e;
    ads = await todas<AnuncioMeta>(`${c.externo_id}/ads`, token, { fields: `id,name,effective_status,adset_id,creative{${campos}}`, limit: "100" }, 30);
  }
  const linhas = ads
    .filter((a) => !so || (a.adset_id && so.has(a.adset_id)))
    .map((a) => {
      const cr = a.adcreatives?.data?.[0] ?? a.creative ?? {};
      return {
        artista_id: c.artista_id,
        anuncio_id: a.id,
        nome: a.name ?? "",
        estado: a.effective_status ?? "",
        miniatura_url: cr.thumbnail_url ?? cr.image_url ?? null,
        link: cr.instagram_permalink_url ?? "",
        formato: cr.object_type ?? "",
        lido_em: new Date().toISOString(),
      };
    });
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await admin.from("meta_anuncios").upsert(linhas.slice(i, i + 500));
    if (error) throw new ErroMeta(error.message);
  }
  return linhas.length;
}

export async function lerInstagram(admin: SupabaseClient, c: Conexao): Promise<number> {
  const token = await tokenDe(admin, c);
  if (!token) throw new ErroMeta("sem acesso guardado", 190, true);
  const ig = c.externo_id;
  const perfil = await graph<{ followers_count?: number }>(ig, token, { fields: "followers_count,media_count,username" });
  let alcance: number | null = null;
  try {
    const r = await graph<{ data?: { name: string; total_value?: { value: number } }[] }>(`${ig}/insights`, token, { metric: "reach", period: "day", metric_type: "total_value" });
    alcance = r.data?.[0]?.total_value?.value ?? null;
  } catch {}
  await admin.from("ig_conta_dia").upsert({ artista_id: c.artista_id, data: hojeSP(), seguidores: perfil.followers_count ?? null, alcance, lido_em: new Date().toISOString() });

  type Midia = { id: string; caption?: string; media_type?: string; media_product_type?: string; permalink?: string; thumbnail_url?: string; media_url?: string; timestamp?: string; like_count?: number; comments_count?: number };
  const midias = (await graph<{ data?: Midia[] }>(`${ig}/media`, token, { fields: "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count", limit: "30" })).data ?? [];
  for (const m of midias) {
    const met: Record<string, number> = {};
    try {
      const r = await graph<{ data?: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(`${m.id}/insights`, token, { metric: "reach,saved,shares,views" });
      for (const d of r.data ?? []) met[d.name] = d.total_value?.value ?? d.values?.[0]?.value ?? 0;
    } catch {}
    const formato = m.media_product_type === "REELS" ? "Reels" : m.media_product_type === "STORY" ? "Story" : m.media_type === "CAROUSEL_ALBUM" ? "Carrossel" : m.media_type === "VIDEO" ? "Vídeo" : "Foto";
    await admin.from("ig_posts").upsert({
      midia_id: m.id,
      artista_id: c.artista_id,
      publicado_em: m.timestamp ?? null,
      formato,
      legenda: (m.caption ?? "").slice(0, 600),
      link: m.permalink ?? "",
      miniatura_url: m.thumbnail_url ?? (m.media_type === "IMAGE" || m.media_type === "CAROUSEL_ALBUM" ? m.media_url : null) ?? null,
      alcance: met.reach ?? null,
      visualizacoes: met.views ?? null,
      curtidas: m.like_count ?? null,
      comentarios: m.comments_count ?? null,
      salvos: met.saved ?? null,
      compartilhamentos: met.shares ?? null,
      atualizado_em: new Date().toISOString(),
    });
  }

  for (const [recorte, quebra] of [["idade", "age"], ["genero", "gender"]] as const) {
    try {
      const r = await graph<{ data?: { total_value?: { breakdowns?: { results?: { dimension_values: string[]; value: number }[] }[] } }[] }>(`${ig}/insights`, token, {
        metric: "follower_demographics",
        period: "lifetime",
        metric_type: "total_value",
        breakdown: quebra,
      });
      const res = r.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
      if (res.length) {
        await admin.from("ig_demografia").delete().eq("artista_id", c.artista_id).eq("recorte", recorte);
        await admin.from("ig_demografia").insert(res.map((x) => ({ artista_id: c.artista_id, recorte, chave: x.dimension_values[0], valor: x.value })));
      }
    } catch {
      // Conta com menos de 100 seguidores não tem esse dado.
    }
  }
  return midias.length;
}

/** O Meta guarda os números de anúncios por 37 meses; a INEZ lê até 36 para não esbarrar no limite. */
export const HISTORICO_MESES = 36;
const JANELA_DIAS = 60;

function somarDias(d: string, n: number): string {
  const x = new Date(d + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/**
 * Volta no tempo lendo anúncios em janelas de 60 dias, até o limite do Meta ou até acabar o tempo.
 * Guarda em conexoes.historico_desde até onde já leu (coluna da migração 0006), para continuar depois.
 * Para quando uma janela vem vazia depois de já ter achado anúncios antes (a conta não existia ainda).
 */
export async function carregarHistorico(admin: SupabaseClient, c: Conexao & { historico_desde?: string | null }, ateMs: number): Promise<{ desde: string; janelas: number; fim: boolean }> {
  const limite = (() => {
    const x = new Date(hojeSP() + "T12:00:00Z");
    x.setUTCMonth(x.getUTCMonth() - HISTORICO_MESES);
    return x.toISOString().slice(0, 10);
  })();
  let desde = c.historico_desde ?? diasAtras(91);
  let janelas = 0;
  let vazias = 0;
  while (desde > limite && Date.now() < ateMs) {
    const ate = somarDias(desde, -1);
    const ini = [somarDias(ate, -(JANELA_DIAS - 1)), limite].sort().reverse()[0];
    const n = await lerAnuncios(admin, c, 0, { desde: ini, ate });
    janelas++;
    desde = ini;
    await admin.from("conexoes").update({ historico_desde: desde }).eq("id", c.id);
    vazias = n ? 0 : vazias + 1;
    // Seis janelas seguidas sem nada (~1 ano): a conta não tinha anúncios antes disso.
    if (vazias >= 6) {
      desde = limite;
      await admin.from("conexoes").update({ historico_desde: limite }).eq("id", c.id);
      break;
    }
  }
  return { desde, janelas, fim: desde <= limite };
}

/** Procura, na conta do artista, outro acesso guardado que consiga ler este ativo. Instagram só usa acessos de login; anúncios preferem o colado à mão. */
async function outroAcesso(admin: SupabaseClient, c: Conexao): Promise<string | null> {
  const { data: art } = await admin.from("artistas").select("conta_id").eq("id", c.artista_id).single();
  if (!art?.conta_id) return null;
  const { data: tokens } = await admin.from("tokens_externos").select("id, token, usuario_externo, criado_em").eq("conta_id", art.conta_id).eq("rede", "meta_ads").order("criado_em", { ascending: false }).limit(8);
  const manual = (t: { usuario_externo: string }) => t.usuario_externo.startsWith("manual:");
  const candidatos = (tokens ?? []).filter((t) => t.id !== c.token_id && (c.rede === "instagram" ? !manual(t) : true)).sort((a, b) => Number(manual(b)) - Number(manual(a)));
  const campos = c.rede === "instagram" ? "id,username,followers_count" : "id,name";
  for (const t of candidatos) {
    const leu = await graph(c.externo_id, t.token, { fields: campos }).then(() => true).catch(() => false);
    if (leu) return t.id;
  }
  return null;
}

/** Lê uma conexão (ou todas, no cron) e grava o estado. */
export async function sincronizar(admin: SupabaseClient, filtro?: { artista?: string; dias?: number; historico?: boolean; historicoMs?: number; /** Hora-limite (ms) para o histórico parar, contando a leitura normal: evita estourar o tempo da função. */ prazo?: number }) {
  let q = admin.from("conexoes").select("id, artista_id, rede, externo_id, token_id").in("rede", ["meta_ads", "instagram"]).neq("externo_id", "").in("estado", ["conectada", "erro"]);
  if (filtro?.artista) q = q.eq("artista_id", filtro.artista);
  const { data } = await q;
  const resultado: { rede: string; artista: string; ok: boolean; msg: string }[] = [];
  for (const c of (data ?? []) as Conexao[]) {
    try {
      const qtd = c.rede === "meta_ads" ? await lerAnuncios(admin, c, filtro?.dias) : await lerInstagram(admin, c);
      await marcar(admin, c, null);
      resultado.push({ rede: c.rede, artista: c.artista_id, ok: true, msg: c.rede === "meta_ads" && ultimoResumo ? `${qtd} registros; conversões por evento no período lido: ${ultimoResumo}` : `${qtd} registros` });
    } catch (e) {
      // O acesso desta conexão falhou (login refeito, app removido). Antes de dar erro, tenta outro acesso da conta que leia este ativo.
      const outro = await outroAcesso(admin, c).catch(() => null);
      if (outro) {
        try {
          const c2 = { ...c, token_id: outro };
          const qtd = c.rede === "meta_ads" ? await lerAnuncios(admin, c2, filtro?.dias) : await lerInstagram(admin, c2);
          await admin.from("conexoes").update({ token_id: outro }).eq("id", c.id);
          await marcar(admin, c, null);
          resultado.push({ rede: c.rede, artista: c.artista_id, ok: true, msg: `${qtd} registros` });
          continue;
        } catch {
          /* fica com o erro original */
        }
      }
      await marcar(admin, c, e);
      resultado.push({ rede: c.rede, artista: c.artista_id, ok: false, msg: e instanceof Error ? e.message : "erro" });
    }
  }
  // Histórico: cada rodada avança um pouco em cada conta de anúncios (sem a coluna da 0006, nada acontece).
  if (filtro?.historico !== false) {
    const fim = Math.min(Date.now() + (filtro?.historicoMs ?? 60_000), filtro?.prazo ?? Number.POSITIVE_INFINITY);
    for (const c of ((data ?? []) as Conexao[]).filter((x) => x.rede === "meta_ads")) {
      const { data: h, error } = await admin.from("conexoes").select("historico_desde").eq("id", c.id).maybeSingle();
      if (error || Date.now() > fim) break;
      try {
        await carregarHistorico(admin, { ...c, historico_desde: (h as { historico_desde?: string | null } | null)?.historico_desde ?? null }, fim);
      } catch {
        /* histórico é complemento: erro aqui não marca a conexão */
      }
    }
  }
  return resultado;
}
