import { sessaoComArtista } from "@/lib/sessao";
import type { Resumo } from "@/lib/resumo";
import { HomeView } from "@/components/telas/Home";

export const metadata = { title: "Home" };

export default async function Home() {
  const s = await sessaoComArtista();
  const [{ data, error }, { data: checagens }] = await Promise.all([
    s.supabase.rpc("painel_resumo", { a: s.atual.id, dias: 28 }),
    s.supabase.rpc("painel_checagens", { a: s.atual.id }),
  ]);
  if (error || !data) return <p className="aviso aviso--ruim">Não consegui ler os números agora. Tente de novo em instantes.</p>;
  return <HomeView r={data as Resumo} checagens={checagens ?? []} papel={s.papel} nome={s.atual.chamar_como || s.atual.nome} />;
}
