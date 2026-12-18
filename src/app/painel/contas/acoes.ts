"use server";

import { revalidatePath } from "next/cache";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { conferirTokenAnuncios, graph, lerContaAnuncio, MANUAL, tokensDoUsuario } from "@/lib/graph";
import { sincronizar } from "@/lib/sincronizar";

type Retorno = { ok: boolean; msg: string };

/** Liga a conta de anúncios ou o Instagram escolhido ao artista aberto. Grava pelo servidor (a tabela não aceita escrita do painel). */
export async function escolherConta(_: Retorno | null, form: FormData): Promise<Retorno> {
  const s = await sessaoComArtista();
  const rede = String(form.get("rede"));
  if (rede !== "meta_ads" && rede !== "instagram") return { ok: false, msg: "rede inválida" };
  if (rede === "meta_ads" && !PODE.operar(s.papel)) return { ok: false, msg: "Só a equipe da Lúdica liga a conta de anúncios." };
  const { data: pode } = await s.supabase.rpc("pode_ver_artista", { a: s.atual.id });
  if (!pode) return { ok: false, msg: "sem permissão" };

  const admin = adminClient();
  let valor = String(form.get("conta") ?? "");
  // Reserva: número da conta digitado. Só vale se o acesso do Meta consegue ler essa conta.
  const numero = String(form.get("numero") ?? "").replace(/\D/g, "");
  const tokens = await tokensDoUsuario(admin, s.uid, s.atual.conta_id);
  if (rede === "meta_ads" && numero) {
    if (!/^\d{5,25}$/.test(numero)) return { ok: false, msg: "Número da conta inválido." };
    if (!tokens.length) return { ok: false, msg: "Conecte os anúncios primeiro." };
    let erro = "erro";
    let achou = false;
    for (const tk of tokens) {
      try {
        const c = await lerContaAnuncio(tk.token, numero);
        valor = `${c.id}|${c.name}`;
        achou = true;
        break;
      } catch (e) {
        erro = e instanceof Error ? e.message : "erro";
      }
    }
    if (!achou) return { ok: false, msg: `O Meta não deixou ler essa conta com este acesso: ${erro}` };
  }
  const [externo, ...resto] = valor.split("|");
  const nome = resto.join("|").slice(0, 120);
  if (!externo) {
    await admin.from("conexoes").update({ estado: "desconectada", externo_id: "", token_id: null }).eq("artista_id", s.atual.id).eq("rede", rede);
    revalidatePath("/painel/contas");
    return { ok: true, msg: "Desligado." };
  }
  if (rede === "meta_ads" ? !/^act_\d{3,25}$/.test(externo) : !/^\d{5,25}$/.test(externo)) return { ok: false, msg: "conta inválida" };
  // Usa o acesso que de fato consegue ler esta conta (o do Instagram não lê anúncios, e o contrário).
  let t: (typeof tokens)[number] | null = null;
  // O acesso colado à mão só serve para anúncios; para o Instagram valem só os acessos do login.
  const candidatos = rede === "instagram" ? tokens.filter((x) => !x.usuario_externo.startsWith(MANUAL)) : tokens;
  const campos = rede === "instagram" ? "id,username,followers_count" : "id,name";
  for (const tk of candidatos) {
    const leu = await graph(externo, tk.token, { fields: campos }).then(() => true).catch(() => false);
    if (leu) {
      t = tk;
      break;
    }
  }
  if (!t) return { ok: false, msg: candidatos.length ? "Nenhum acesso do Meta consegue ler essa conta. Conecte de novo." : "Conecte com o Facebook primeiro." };
  const { error } = await admin.from("conexoes").upsert(
    { artista_id: s.atual.id, rede, externo_id: externo, nome, estado: "conectada", token_id: t.id, conectada_por: s.uid, conectada_em: new Date().toISOString(), erro: "" },
    { onConflict: "artista_id,rede" },
  );
  if (error) return { ok: false, msg: error.message };
  const r = await sincronizar(admin, { artista: s.atual.id, dias: 92, historico: false });
  const deste = r.find((x) => x.rede === rede);
  revalidatePath("/painel", "layout");
  return deste?.ok ? { ok: true, msg: `Conectado e lido (${deste.msg}).` } : { ok: false, msg: `Conectado, mas a leitura falhou: ${deste?.msg ?? "sem resposta"}` };
}

export async function lerAgora(_: Retorno | null): Promise<Retorno> {
  const s = await sessaoComArtista();
  const { data: pode } = await s.supabase.rpc("pode_ver_artista", { a: s.atual.id });
  if (!pode) return { ok: false, msg: "sem permissão" };
  // A função tem 300 s. A leitura normal pode levar uns 3 minutos numa conta grande; o histórico usa só o que sobrar até 220 s.
  const r = await sincronizar(adminClient(), { artista: s.atual.id, dias: 92, historicoMs: 150_000, prazo: Date.now() + 220_000 });
  revalidatePath("/painel", "layout");
  if (!r.length) return { ok: false, msg: "Nada conectado para ler." };
  const ruins = r.filter((x) => !x.ok);
  return ruins.length ? { ok: false, msg: ruins.map((x) => `${x.rede === "meta_ads" ? "Anúncios" : "Instagram"}: ${x.msg}`).join(" · ") } : { ok: true, msg: `Tudo lido agora. ${r.map((x) => `${x.rede === "meta_ads" ? "Anúncios" : "Instagram"}: ${x.msg}`).join(" · ")}` };
}

/** Guarda o acesso de anúncios colado à mão (token de usuário de sistema do portfólio). Só o dono; fica só no servidor. */
export async function salvarTokenAnuncios(_: Retorno | null, form: FormData): Promise<Retorno> {
  const s = await sessaoComArtista();
  if (!PODE.equipe(s.papel)) return { ok: false, msg: "Só o dono da conta guarda esse acesso." };
  const token = String(form.get("token") ?? "").trim();
  if (!/^[A-Za-z0-9_\-|]{50,600}$/.test(token)) return { ok: false, msg: "Isso não parece um token do Meta. Copie o texto inteiro, sem espaços." };
  const c = await conferirTokenAnuncios(token);
  if (!c.ok) return { ok: false, msg: c.msg };
  const admin = adminClient();
  const { data: novo, error } = await admin
    .from("tokens_externos")
    .insert({ conta_id: s.atual.conta_id, rede: "meta_ads", usuario_externo: `${MANUAL}${c.nome}`, token, expira_em: null, criado_por: s.uid })
    .select("id")
    .single();
  if (error || !novo) return { ok: false, msg: "Não deu para guardar. Tente de novo." };
  // Conexões de anúncios que usavam um acesso colado antes passam para o novo; os antigos saem.
  const { data: velhos } = await admin.from("tokens_externos").select("id").eq("conta_id", s.atual.conta_id).eq("rede", "meta_ads").like("usuario_externo", `${MANUAL}%`).neq("id", novo.id);
  for (const v of velhos ?? []) {
    await admin.from("conexoes").update({ token_id: novo.id }).eq("token_id", v.id);
    await admin.from("tokens_externos").delete().eq("id", v.id);
  }
  revalidatePath("/painel/contas");
  return { ok: true, msg: `Acesso guardado: ${c.nome}. Agora escolha a conta de anúncios abaixo.` };
}
