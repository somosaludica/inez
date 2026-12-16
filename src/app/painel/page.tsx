import { sessaoComArtista } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { HomeView } from "@/components/telas/Home";

export const metadata = { title: "Home" };

const PERIODOS = [7, 28, 90];

export default async function Home({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const s = await sessaoComArtista();
  const pedido = Number((await searchParams).dias);
  const dias = PERIODOS.includes(pedido) ? pedido : 28;
  const desde = new Date(Date.now() - (dias + 1) * 86400_000).toISOString().slice(0, 10);
  const [{ data, error }, { data: checagens }, { data: conexoes }, evs] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
    s.supabase.from("conexoes").select("rede, estado, externo_id").eq("artista_id", s.atual.id),
    // Nome do evento contado em cada anúncio (coluna da migração 0004; sem ela, a tabela só não mostra o nome).
    s.supabase.from("meta_anuncios_dia").select("anuncio_id, evento").eq("artista_id", s.atual.id).gte("data", desde).neq("evento", "").limit(5000),
  ]);
  if (error || !data) return <p className="aviso aviso--ruim">Não consegui ler os números agora. Tente de novo em instantes.</p>;
  const eventos: Record<string, string> = {};
  for (const e of (evs.data ?? []) as { anuncio_id: string; evento: string }[]) eventos[e.anuncio_id] = e.evento;
  const caidas = (conexoes ?? []).filter((c) => c.externo_id && (c.estado === "erro" || c.estado === "expirada")).map((c) => c.rede as string);
  return <HomeView r={data as Resumo} checagens={checagens ?? []} papel={s.papel} nome={s.atual.chamar_como || s.atual.nome} dias={dias} eventos={eventos} caidas={caidas} />;
}
