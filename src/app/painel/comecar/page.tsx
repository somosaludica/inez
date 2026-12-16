import Link from "next/link";
import { sessao } from "@/lib/sessao";

export const metadata = { title: "Começar" };

export default async function Comecar() {
  const s = await sessao();
  return (
    <section className="cartao vidro" style={{ maxWidth: 640 }}>
      <h1 className="titulo-pagina">Olá{s.perfil.nome ? `, ${s.perfil.nome}` : ""}.</h1>
      {s.donoDe.length ? (
        <>
          <p className="sub-pagina">Ainda não há artistas na conta. Crie o primeiro para começar.</p>
          <p style={{ marginTop: 20 }}>
            <Link href="/painel/equipe" className="pilula pilula--cheia">
              criar artista
            </Link>
          </p>
        </>
      ) : (
        <p className="sub-pagina">Seu acesso ainda não está ligado a nenhum artista. Fale com a Lúdica.</p>
      )}
    </section>
  );
}
