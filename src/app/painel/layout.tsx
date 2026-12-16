import Link from "next/link";
import "../painel.css";
import { sessao } from "@/lib/sessao";
import { Trilho } from "@/components/Trilho";
import { Icone } from "@/components/Icone";
import { sair, trocarArtista, trocarTema } from "./acoes";
import { Suspense } from "react";
import { BotaoForm, SinalDeClique } from "@/components/SinalDeClique";
import { PODE } from "@/lib/sessao-tipos";

export const dynamic = "force-dynamic";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const s = await sessao();
  const outroTema = s.tema === "claro" ? "escuro" : "claro";
  return (
    <div className="inez" data-tema={s.tema}>
      <Suspense fallback={null}>
        <SinalDeClique />
      </Suspense>
      <header className="topo">
        <Link href="/painel" className="marca">
          <span className="marca__ponto" aria-hidden="true" />
          <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
        </Link>
        <div className="topo__acoes">
          {s.artistas.length > 1 ? (
            <form action={trocarArtista} className="topo__acoes">
              <label className="esconder" htmlFor="artista">
                Artista
              </label>
              <select id="artista" name="artista" defaultValue={s.atual?.id} className="pilula vidro">
                {s.artistas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </select>
              <BotaoForm className="pilula vidro">abrir</BotaoForm>
            </form>
          ) : s.atual ? (
            <span className="pilula vidro">{s.atual.nome}</span>
          ) : null}
          {s.atual ? (
            <Link href="/painel/relatorio" className="pilula pilula--cheia">
              <Icone nome="relatorio" tamanho={16} />
              Relatório
            </Link>
          ) : null}
          {s.atual ? (
            <Link href="/painel/ajustes" className="pilula vidro" title="Página do fã, pixel do Meta e filtro de robôs">
              <Icone nome="ajustes" tamanho={16} />
              Ajustes
            </Link>
          ) : null}
          <Link href="/painel/conta" className="pilula vidro redondo" aria-label="Sua conta">
            <Icone nome="publico" tamanho={18} />
          </Link>
          <form action={trocarTema}>
            <input type="hidden" name="tema" value={outroTema} />
            <BotaoForm className="pilula vidro redondo" aria-label={`Mudar para o tema ${outroTema}`}>
              <Icone nome="tema" tamanho={18} />
            </BotaoForm>
          </form>
          <form action={sair}>
            <BotaoForm className="pilula vidro redondo" aria-label="Sair">
              <Icone nome="sair" tamanho={18} />
            </BotaoForm>
          </form>
        </div>
      </header>
      <div className="corpo">
        <Trilho dono={s.papel ? PODE.equipe(s.papel) : false} />
        <main className="principal">{children}</main>
      </div>
    </div>
  );
}
