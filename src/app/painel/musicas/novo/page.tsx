import { redirect } from "next/navigation";
import { sessaoComArtista, PODE } from "@/lib/sessao";
import { Formulario } from "@/components/Formulario";
import { criarLink } from "../acoes";

export const metadata = { title: "Novo link" };

export default async function NovoLink() {
  const s = await sessaoComArtista();
  if (!PODE.operar(s.papel)) redirect("/painel/musicas");
  return (
    <>
      <h1 className="titulo-pagina">Novo link de {s.atual.nome}</h1>
      <p className="sub-pagina">
        Cole o link da música no Spotify, Deezer ou Apple Music, ou o ISRC (faixa) ou UPC (álbum). A INEZ acha as outras plataformas, o nome e a capa.
      </p>
      <section className="cartao vidro" style={{ marginTop: 24, maxWidth: 720 }}>
        <Formulario acao={criarLink} botao="criar link">
          <label className="campo">
            <span>Link, ISRC ou UPC</span>
            <input name="entrada" placeholder="https://open.spotify.com/track/… ou BRXXX2600001" autoComplete="off" />
          </label>
          <label className="campo">
            <span>Nome da música (opcional)</span>
            <input name="titulo" maxLength={140} placeholder="se a busca não achar, use este nome" />
            <small>Música que ainda não saiu não aparece nas plataformas: crie com o nome e o ISRC, e busque de novo no dia do lançamento.</small>
          </label>
        </Formulario>
      </section>
    </>
  );
}
