import { sessao } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { BemVindoView } from "@/components/telas/BemVindo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Boas-vindas" };

/** Aparece a cada entrada: boas-vindas da INEZ com três frases tiradas dos números do artista. */
export default async function BemVindo() {
  const s = await sessao();
  const nome = s.atual?.chamar_como || s.atual?.nome || s.perfil.nome || "";
  if (!s.atual) return <BemVindoView nome={nome} r={null} problemas={0} />;
  const [{ data }, { data: chec }] = await Promise.all([s.supabase.rpc("painel_resumo", { a: s.atual.id, dias: 28 }), s.supabase.rpc("painel_checagens", { a: s.atual.id })]);
  const problemas = ((chec ?? []) as { ok: boolean }[]).filter((c) => !c.ok).length;
  return <BemVindoView nome={nome} r={data as Resumo | null} problemas={problemas} />;
}
