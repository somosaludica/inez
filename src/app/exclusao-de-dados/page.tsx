import "../painel.css";

export const metadata = { title: "Exclusão de dados" };

/** Instruções de exclusão de dados (URL pedida pelo Meta na revisão do app). */
export default function Exclusao() {
  return (
    <div className="inez">
      <main className="texto" style={{ margin: "0 auto", padding: "24px 0 64px" }}>
        <p className="marca" style={{ margin: 0 }}>
          <span className="marca__ponto" aria-hidden="true" />
          <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
        </p>
        <h1>Como pedir a exclusão dos seus dados</h1>

        <h2>Se você é fã e deixou seu e-mail</h2>
        <p>
          Escreva para <a href="mailto:privacidade@somosaludica.com?subject=Excluir%20meus%20dados%20da%20INEZ">privacidade@somosaludica.com</a> com o assunto
          &quot;Excluir meus dados da INEZ&quot;, a partir do mesmo e-mail que você cadastrou, dizendo de qual artista. Apagamos o contato e confirmamos por e-mail em até 15
          dias. As contagens de visitas e plays não têm seu nome nem e-mail; o IP delas é apagado sozinho em até 30 dias.
        </p>

        <h2>Se você conectou o Facebook ou o Instagram na INEZ</h2>
        <ol>
          <li>No painel da INEZ, abra Contas e escolha &quot;nenhuma&quot; nas contas conectadas; a INEZ para de ler na hora.</li>
          <li>
            No Facebook, vá em Configurações e privacidade › Configurações › Apps e sites, encontre &quot;INEZ&quot; e remova. Isso cancela o acesso de leitura que a INEZ tinha.
          </li>
          <li>
            Para apagar também o que já foi lido (números de anúncios e do Instagram) e seu login, escreva para{" "}
            <a href="mailto:privacidade@somosaludica.com?subject=Excluir%20dados%20do%20Meta%20na%20INEZ">privacidade@somosaludica.com</a>. Apagamos em até 15 dias e
            confirmamos por e-mail.
          </li>
        </ol>

        <p>
          Veja também a <a href="/privacidade">política de privacidade</a>.
        </p>
      </main>
    </div>
  );
}
