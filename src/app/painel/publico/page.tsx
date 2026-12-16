import { sessaoComArtista } from "@/lib/sessao";
import { nomePais, n } from "@/lib/formato";
import type { Resumo } from "@/lib/resumo";
import { Geo } from "@/components/Geo";
import { Barras } from "@/components/Grafico";

export const metadata = { title: "Público" };

const APP: Record<string, string> = { instagram: "dentro do Instagram", facebook: "dentro do Facebook", tiktok: "dentro do TikTok", whatsapp: "dentro do WhatsApp", navegador: "navegador" };
const APARELHO: Record<string, string> = { mobile: "celular", tablet: "tablet", desktop: "computador" };

export default async function Publico() {
  const s = await sessaoComArtista();
  const { data } = await s.supabase.rpc("painel_resumo", { a: s.atual.id, dias: 28 });
  const r = data as Resumo;
  if (!r) return <p className="aviso aviso--ruim">Não consegui ler os números agora.</p>;
  const totalVisitas = r.paises.reduce((a, b) => a + b.n, 0);
  const fora = r.paises.filter((p) => p.pais !== "BR").reduce((a, b) => a + b.n, 0);

  return (
    <>
      <h1 className="titulo-pagina">Público</h1>
      <p className="sub-pagina">
        Quem abriu os links de {s.atual.nome} nos últimos 28 dias: {n(r.visitantes)} pessoas
        {totalVisitas && fora ? `, ${Math.round((fora / totalVisitas) * 100)}% fora do Brasil` : ""}. A localização é aproximada, pela rede de quem acessa.
      </p>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Onde está quem ouve
              <small>deslize ou toque para ver Brasil, mundo e cidades</small>
            </h2>
          </div>
          <Geo
            estados={Object.fromEntries(r.estados.map((e) => [e.estado, e.n]))}
            mundo={r.paises.map((p) => ({ nome: nomePais(p.pais), n: p.n }))}
            cidades={r.cidades.map((c) => ({ nome: c.cidade, n: c.n, sub: c.pais === "BR" ? undefined : nomePais(c.pais) }))}
          />
        </section>
      </div>
      <div className="nivel">
        <b>2 · Manager</b>
        <span>como chegam e de qual aparelho</span>
      </div>
      <div className="linha">
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Onde a página abriu
              <small>app em que a pessoa estava quando tocou no link</small>
            </h2>
          </div>
          <Barras itens={Object.entries(r.apps).map(([k, v]) => ({ nome: APP[k] ?? k, n: v })).sort((a, b) => b.n - a.n)} />
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>Aparelho</h2>
          </div>
          <Barras itens={Object.entries(r.aparelhos).map(([k, v]) => ({ nome: APARELHO[k] ?? k, n: v })).sort((a, b) => b.n - a.n)} />
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Gênero e idade
              <small>vem do Instagram do artista (seguidores), quando conectado</small>
            </h2>
          </div>
          <p className="vazio">Aparece depois que o Instagram for conectado em Contas e o Meta aprovar o app.</p>
        </section>
      </div>
    </>
  );
}
