import { sessao } from "@/lib/sessao";
import { dataHora } from "@/lib/formato";
import { Formulario } from "@/components/Formulario";
import { definirSenha, salvarNome, testarComoFa } from "./acoes";

export const metadata = { title: "Sua conta" };

export default async function Conta({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const s = await sessao();
  const { senha } = await searchParams;
  const { data: equipe } = await s.supabase.rpc("sou_equipe");
  const testando = s.perfil.testar_como_fa_ate && new Date(s.perfil.testar_como_fa_ate) > new Date();

  return (
    <>
      <h1 className="titulo-pagina">Sua conta</h1>
      <p className="sub-pagina">{s.perfil.email}</p>
      <div className="linha">
        <section className="cartao vidro" id="senha">
          <div className="cabeca">
            <h2>
              {senha ? "Crie sua senha" : "Trocar senha"}
              <small>pelo menos 10 caracteres</small>
            </h2>
          </div>
          <Formulario acao={definirSenha} botao="salvar senha">
            <label className="campo">
              <span>Nova senha</span>
              <input type="password" name="senha" autoComplete="new-password" minLength={10} required />
            </label>
            <label className="campo">
              <span>Repita a senha</span>
              <input type="password" name="senha2" autoComplete="new-password" minLength={10} required />
            </label>
          </Formulario>
        </section>
        <section className="cartao vidro">
          <div className="cabeca">
            <h2>Seu nome</h2>
          </div>
          <Formulario acao={salvarNome} botao="salvar">
            <label className="campo">
              <span>Nome</span>
              <input name="nome" defaultValue={s.perfil.nome} maxLength={80} />
            </label>
          </Formulario>
        </section>
      </div>
      {s.donoDe.length ? (
        <div className="linha">
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <div className="cabeca">
              <h2>
                Equipe e artistas
                <small>dar acesso a artistas, managers e gestores; criar artistas</small>
              </h2>
              <a className="pilula" href="/painel/equipe">
                abrir
              </a>
            </div>
          </section>
        </div>
      ) : null}
      {equipe ? (
        <div className="linha" id="testar">
          <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
            <div className="cabeca">
              <h2>
                Testar como fã
                <small>
                  Normalmente, o que a equipe faz nos links não conta nem vai para o Meta. Ligue aqui para testar eventos por 2 horas, neste login, em qualquer aparelho em
                  que você estiver conectado.
                </small>
              </h2>
              <span className={`chip ${testando ? "chip--quente" : ""}`}>{testando ? `ligado até ${dataHora(s.perfil.testar_como_fa_ate)}` : "desligado"}</span>
            </div>
            <Formulario acao={testarComoFa} botao={testando ? "parar o teste" : "testar como fã por 2 horas"} classe="pilula">
              <input type="hidden" name="ligar" value={testando ? "0" : "1"} />
            </Formulario>
          </section>
        </div>
      ) : null}
    </>
  );
}
