import { sessaoComArtista } from "@/lib/sessao";
import { SECOES } from "@/lib/relatorio";
import { EscolherRelatorio } from "@/components/EscolherRelatorio";

export const metadata = { title: "Relatório" };

export default async function Relatorio() {
  const s = await sessaoComArtista();
  const { data: links } = await s.supabase.from("smart_links").select("id, titulo").eq("artista_id", s.atual.id).order("criado_em", { ascending: false });
  return (
    <>
      <h1 className="titulo-pagina">Relatório de {s.atual.nome}</h1>
      <p className="sub-pagina">
        Um PDF em formato de apresentação, com o período que você escolher. Abre numa aba nova pronto para salvar: no diálogo de impressão, escolha &quot;Salvar como PDF&quot;.
      </p>
      <EscolherRelatorio secoes={SECOES.map((x) => ({ ...x }))} links={links ?? []} />
    </>
  );
}
