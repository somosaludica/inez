import { redirect } from "next/navigation";
import { sessao } from "@/lib/sessao";
import { Formulario } from "@/components/Formulario";
import { Convite } from "@/components/Convite";
import { convidar, criarArtista, removerMembro } from "./acoes";

export const metadata = { title: "Equipe e artistas" };

const PAPEL: Record<string, string> = { dono: "Dono", gestor: "Gestor", artista: "Artista" };

export default async function Equipe() {
  const s = await sessao();
  if (!s.donoDe.length) redirect("/painel");
  const { data: membros } = await s.supabase.from("membros").select("id, user_id, papel, artista_id, criado_em").in("conta_id", s.donoDe).order("criado_em");
  const ids = [...new Set((membros ?? []).map((m) => m.user_id))];
  const { data: perfis } = ids.length ? await s.supabase.from("perfis").select("id, nome, email").in("id", ids) : { data: [] };
  const pessoa = new Map((perfis ?? []).map((p) => [p.id, p]));
  const artista = new Map(s.artistas.map((a) => [a.id, a.nome]));

  return (
    <>
      <h1 className="titulo-pagina">Equipe e artistas</h1>
      <p className="sub-pagina">Quem entra na INEZ e o que cada um vê. A regra vale no banco, não só na tela.</p>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "2 1 480px" }}>
          <div className="cabeca">
            <h2>
              Dar acesso
              <small>gera um link para a pessoa criar a própria senha (vale 7 dias, uma vez). Esqueceu a senha? Gere de novo com o mesmo e-mail</small>
            </h2>
          </div>
          <Convite acao={convidar} artistas={s.artistas.map((a) => ({ id: a.id, nome: a.nome }))} />
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>
              Novo artista
              <small>o endereço vira inez.somosaludica.com/endereço/música</small>
            </h2>
          </div>
          <Formulario acao={criarArtista} botao="criar artista">
            <label className="campo">
              <span>Nome artístico</span>
              <input name="nome" required maxLength={80} />
            </label>
            <label className="campo">
              <span>Endereço (opcional)</span>
              <input name="slug" maxLength={40} pattern="[a-z0-9-]*" placeholder="gerado do nome" />
            </label>
          </Formulario>
        </section>
      </div>
      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>Quem tem acesso</h2>
          </div>
          <div className="tabela-rola">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Pessoa</th>
                  <th>Papel</th>
                  <th>Artista</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(membros ?? []).map((m) => {
                  const p = pessoa.get(m.user_id);
                  return (
                    <tr key={m.id}>
                      <td>
                        {p?.nome || p?.email || m.user_id}
                        {p?.nome ? <span className="mudo" style={{ display: "block", fontSize: 12 }}>{p.email}</span> : null}
                      </td>
                      <td>{PAPEL[m.papel]}</td>
                      <td>{m.artista_id ? artista.get(m.artista_id) : "todos"}</td>
                      <td className="num">
                        {m.user_id === s.uid && m.papel === "dono" ? null : (
                          <form action={removerMembro}>
                            <input type="hidden" name="id" value={m.id} />
                            <button className="pilula pilula--perigo" type="submit">
                              tirar acesso
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
