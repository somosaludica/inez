"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { buscarMusica, type Achado } from "@/lib/busca";
import { PLATAFORMAS, urlValida, type PlataformaDoLink } from "@/lib/plataformas";
import { slugDe } from "@/lib/slug";
import { idPlaylistSpotify, lerPlaylistSpotify, linkQueToca, playlistDoDestino } from "@/lib/playlist";

export type Retorno = { ok: boolean; msg: string };

async function operador() {
  const s = await sessaoComArtista();
  if (!PODE.operar(s.papel)) throw new Error("Só a equipe da Lúdica cria e edita links.");
  return s;
}

function montarPlataformas(achados: Record<string, string>, antes: PlataformaDoLink[] = []): PlataformaDoLink[] {
  return Object.keys(PLATAFORMAS).map((chave) => {
    const velho = antes.find((p) => p.chave === chave);
    const auto = achados[chave];
    // Link digitado à mão vale mais que o achado automático.
    if (velho && velho.url && velho.auto === false) return velho;
    return { chave, url: auto ?? velho?.url ?? "", auto: Boolean(auto) || Boolean(velho?.auto), ativo: velho?.ativo ?? true };
  });
}

export async function criarLink(_: Retorno | null, form: FormData): Promise<Retorno> {
  let id = "";
  try {
    const s = await operador();
    const entrada = String(form.get("entrada") ?? "").trim().slice(0, 500);
    const tituloMao = String(form.get("titulo") ?? "").trim().slice(0, 140);
    if (!entrada && !tituloMao) return { ok: false, msg: "Cole um link, ISRC ou UPC, ou escreva o nome da música." };
    // Link de playlist do Spotify: abre tocando a primeira música da playlist.
    const idPlaylist = idPlaylistSpotify(entrada);
    let achado: Achado | null = null;
    if (idPlaylist) {
      const pl = await lerPlaylistSpotify(idPlaylist);
      if (!pl) return { ok: false, msg: "Não consegui ler essa playlist. Confira se ela é pública e se o link está inteiro." };
      if (!pl.primeira) return { ok: false, msg: "A playlist está vazia ou a primeira música não está disponível para tocar." };
      achado = { tipo: "faixa", titulo: pl.nome, artista: pl.dono, capa: pl.capa, isrc: "", upc: "", lancamento: "", links: { spotify: linkQueToca(pl.primeira.id, pl.id) }, mensagem: "" };
    } else if (entrada) {
      achado = await buscarMusica(entrada, s.atual.nome);
    }
    const titulo = tituloMao || achado?.titulo || "";
    if (!titulo) return { ok: false, msg: `${achado?.mensagem ?? "Não achei a música"}. Escreva o nome da música para criar o link mesmo assim.` };

    const base = slugDe(titulo) || "musica";
    const { data: existentes } = await s.supabase.from("smart_links").select("slug").eq("artista_id", s.atual.id).like("slug", `${base}%`);
    const usados = new Set((existentes ?? []).map((x) => x.slug));
    let slug = base;
    for (let k = 2; usados.has(slug); k++) slug = `${base}-${k}`;

    const { data, error } = await s.supabase
      .from("smart_links")
      .insert({
        artista_id: s.atual.id,
        slug,
        titulo,
        subtitulo: "",
        capa_url: achado?.capa || null,
        entrada: entrada || null,
        isrc: achado?.isrc || null,
        upc: achado?.upc || null,
        plataformas: montarPlataformas(achado?.links ?? {}),
        criado_por: s.uid,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, msg: `Não deu para criar: ${error?.message ?? "erro"}` };
    id = data.id;
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
  revalidatePath("/painel/musicas");
  redirect(`/painel/musicas/${id}?novo=1`);
}

export async function salvarLink(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const s = await operador();
    const id = String(form.get("id") ?? "");
    const { data: atual } = await s.supabase.from("smart_links").select("plataformas").eq("id", id).eq("artista_id", s.atual.id).maybeSingle();
    if (!atual) return { ok: false, msg: "Link não encontrado." };
    const antes = (atual.plataformas ?? []) as PlataformaDoLink[];

    const titulo = String(form.get("titulo") ?? "").trim().slice(0, 140);
    const slug = slugDe(String(form.get("slug") ?? ""));
    if (!titulo) return { ok: false, msg: "A música precisa de um nome." };
    if (!slug) return { ok: false, msg: "O endereço precisa de letras ou números." };
    const capa = String(form.get("capa_url") ?? "").trim();
    if (capa && !/^https:\/\/\S+$/.test(capa)) return { ok: false, msg: "A capa precisa ser um endereço https." };

    // Link de playlist colado no campo do Spotify: troca pelo link que abre tocando a primeira música.
    let spotifyPlaylist = "";
    const colado = String(form.get("url_spotify") ?? "").trim();
    const idPl = idPlaylistSpotify(colado);
    if (idPl) {
      const pl = await lerPlaylistSpotify(idPl);
      if (!pl?.primeira) return { ok: false, msg: "Não consegui ler a primeira música dessa playlist. Confira se ela é pública e não está vazia." };
      spotifyPlaylist = linkQueToca(pl.primeira.id, pl.id);
    }

    // Link de playlist já existente: o seletor diz qual música abre tocando.
    // "" = sempre a primeira da playlist (o detector acompanha a ordem); um ID = música fixa escolhida.
    let fixa: boolean | null = null;
    const idAtual = playlistDoDestino(colado);
    if (!spotifyPlaylist && idAtual && form.has("faixa_playlist")) {
      const escolha = String(form.get("faixa_playlist") ?? "");
      const pl = await lerPlaylistSpotify(idAtual);
      if (escolha) {
        if (pl && !pl.faixas.some((f) => f.id === escolha)) return { ok: false, msg: "Essa música não está mais na playlist. Escolha outra." };
        if (!/^[A-Za-z0-9]{22}$/.test(escolha)) return { ok: false, msg: "Música inválida." };
        spotifyPlaylist = linkQueToca(escolha, idAtual);
        fixa = true;
      } else {
        if (!pl?.primeira) return { ok: false, msg: "Não consegui ler a primeira música da playlist agora. Tente de novo em instantes." };
        spotifyPlaylist = linkQueToca(pl.primeira.id, idAtual);
        fixa = false;
      }
    }

    const erros: string[] = [];
    const plataformas: PlataformaDoLink[] = Object.keys(PLATAFORMAS).map((chave) => {
      const url = chave === "spotify" && spotifyPlaylist ? spotifyPlaylist : String(form.get(`url_${chave}`) ?? "").trim();
      const ativo = form.get(`ativo_${chave}`) === "1";
      const velho = antes.find((p) => p.chave === chave);
      if (url && !urlValida(chave, url)) erros.push(PLATAFORMAS[chave as keyof typeof PLATAFORMAS]);
      // Link de playlist fica "automático": o detector atualiza sozinho se a primeira música da playlist mudar.
      const auto = chave === "spotify" && fixa !== null ? !fixa : (chave === "spotify" && Boolean(spotifyPlaylist)) || Boolean(velho?.auto && velho.url === url) || Boolean(playlistDoDestino(url) && playlistDoDestino(velho?.url) === playlistDoDestino(url) && velho?.auto);
      return { chave, url: url && urlValida(chave, url) ? url : "", ativo, auto };
    });
    if (erros.length) return { ok: false, msg: `Endereço que não é da plataforma: ${erros.join(", ")}. Use o link https da própria plataforma.` };

    const { error } = await s.supabase
      .from("smart_links")
      .update({
        titulo,
        subtitulo: String(form.get("subtitulo") ?? "").trim().slice(0, 140),
        mensagem: String(form.get("mensagem") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 280),
        slug,
        capa_url: capa || null,
        pede_contato: form.get("pede_contato") === "1",
        no_ar: form.get("no_ar") === "1",
        plataformas,
      })
      .eq("id", id);
    if (error)
      return {
        ok: false,
        msg:
          error.code === "23505"
            ? "Já existe uma música com esse endereço."
            : /mensagem/.test(error.message)
              ? "Falta rodar a migração 0003 no Supabase para salvar a mensagem."
              : `Não deu para salvar: ${error.message}`,
      };
    revalidatePath(`/painel/musicas/${id}`);
    revalidatePath("/painel/musicas");
    return { ok: true, msg: "Salvo. A página do fã já está atualizada." };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

export async function buscarDeNovo(_: Retorno | null, form: FormData): Promise<Retorno> {
  try {
    const s = await operador();
    const id = String(form.get("id") ?? "");
    const { data: l } = await s.supabase.from("smart_links").select("entrada, isrc, upc, plataformas, capa_url").eq("id", id).eq("artista_id", s.atual.id).maybeSingle();
    if (!l) return { ok: false, msg: "Link não encontrado." };
    const idPl = playlistDoDestino((l.plataformas as PlataformaDoLink[]).find((p) => p.chave === "spotify")?.url) ?? idPlaylistSpotify(l.entrada ?? "");
    if (idPl) {
      const pl = await lerPlaylistSpotify(idPl);
      if (!pl?.primeira) return { ok: false, msg: "Não consegui ler a playlist agora. Confira se ela continua pública." };
      // Música escolhida à mão fica; só o modo "sempre a primeira" acompanha a ordem da playlist.
      const sp = (l.plataformas as PlataformaDoLink[]).find((p) => p.chave === "spotify");
      if (sp?.auto === false) {
        const fixa = sp.url.match(/track\/([A-Za-z0-9]{22})/)?.[1];
        const f = pl.faixas.find((x) => x.id === fixa);
        return f
          ? { ok: true, msg: `A música escolhida, "${f.titulo}", continua na playlist. Nada mudou.` }
          : { ok: false, msg: "A música escolhida saiu da playlist. Escolha outra no seletor e salve." };
      }
      const plataformas = (l.plataformas as PlataformaDoLink[]).map((p) => (p.chave === "spotify" ? { ...p, url: linkQueToca(pl.primeira!.id, pl.id), auto: true } : p));
      const { error } = await s.supabase.from("smart_links").update({ plataformas, capa_url: l.capa_url || pl.capa || null }).eq("id", id);
      if (error) return { ok: false, msg: error.message };
      revalidatePath(`/painel/musicas/${id}`);
      return { ok: true, msg: `Playlist relida: abre tocando "${pl.primeira.titulo}"${pl.primeira.artista ? ` (${pl.primeira.artista})` : ""}.` };
    }
    const achado = await buscarMusica(l.isrc || l.upc || l.entrada || "", s.atual.nome);
    const { error } = await s.supabase
      .from("smart_links")
      .update({ plataformas: montarPlataformas(achado.links, l.plataformas as PlataformaDoLink[]), capa_url: l.capa_url || achado.capa || null, isrc: l.isrc || achado.isrc || null, upc: l.upc || achado.upc || null })
      .eq("id", id);
    if (error) return { ok: false, msg: error.message };
    revalidatePath(`/painel/musicas/${id}`);
    return { ok: true, msg: achado.mensagem };
  } catch (e) {
    return { ok: false, msg: e instanceof Error ? e.message : "erro" };
  }
}

export async function apagarLink(form: FormData) {
  const s = await operador();
  await s.supabase.from("smart_links").delete().eq("id", String(form.get("id") ?? "")).eq("artista_id", s.atual.id);
  revalidatePath("/painel/musicas");
  redirect("/painel/musicas");
}
