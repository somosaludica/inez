import "../painel.css";

export const metadata = { title: "Política de privacidade" };

/** Página pública exigida pelo Meta e pela LGPD. Linguagem simples. Revisar com advogado antes do lançamento aberto. */
export default function Privacidade() {
  return (
    <div className="inez">
      <main className="texto" style={{ margin: "0 auto", padding: "24px 0 64px" }}>
        <p className="marca" style={{ margin: 0 }}>
          <span className="marca__ponto" aria-hidden="true" />
          <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
        </p>
        <h1>Política de privacidade da INEZ</h1>
        <p>Atualizada em 16 de dezembro de 2026.</p>
        <p>
          A INEZ é uma ferramenta da Lúdica Marketing (São Paulo, Brasil) que cria páginas de música (&quot;smart links&quot;) para artistas e mostra a eles e às suas equipes como
          as campanhas estão indo. Esta página explica, sem juridiquês, o que coletamos, por quê, por quanto tempo e como você pede para apagar.
        </p>

        <h2>1. Quem abre a página de uma música (fãs)</h2>
        <p>Quando você abre um link da INEZ, registramos:</p>
        <ul>
          <li>a música, a plataforma em que você tocou para ouvir e se voltou à página;</li>
          <li>de onde veio o acesso (por exemplo, um anúncio, o Instagram ou um link direto), lido do próprio endereço;</li>
          <li>tipo de aparelho, sistema e o app em que a página abriu;</li>
          <li>cidade, estado e país aproximados, deduzidos da rede;</li>
          <li>o endereço IP, que apagamos em até 30 dias, e um identificador aleatório guardado num cookie do seu navegador.</li>
        </ul>
        <p>
          Usamos isso para contar visitas e plays, separar acessos de robôs e mostrar ao artista de onde vem o público. Não vendemos esses dados.
        </p>

        <h2>2. Pixel do Meta e API de Conversões</h2>
        <p>
          Quando o artista usa anúncios no Facebook e no Instagram, a página do artista avisa o Meta (pelo pixel no navegador e pela API de Conversões no servidor) que alguém
          visitou, tocou para ouvir ou deixou o contato. Isso serve para medir e otimizar os anúncios do próprio artista. Os dados enviados são: o evento, o horário, o endereço
          da página, IP, navegador, os cookies do Meta (_fbp e _fbc) e um identificador aleatório transformado em código (hash). Se você deixar o e-mail, ele vai ao Meta só
          em forma de código (hash SHA-256). O Meta trata esses dados segundo a política dele:{" "}
          <a href="https://www.facebook.com/privacy/policy" target="_blank" rel="noopener">
            facebook.com/privacy/policy
          </a>
          .
        </p>

        <h2>3. Contato deixado por fãs</h2>
        <p>
          Se você marcar a caixa e deixar o e-mail, ele fica com o artista daquela página para mandar novidades. Guardamos o texto exato que você aceitou e quando. Você pode
          pedir para apagar a qualquer momento (veja o item 6).
        </p>

        <h2>4. Artistas e equipes que usam o painel</h2>
        <p>
          Para quem entra no painel, guardamos nome, e-mail e o que cada um pode ver. Quando o artista ou a equipe conecta contas do Meta (anúncios e Instagram), a INEZ guarda
          um acesso de leitura, no servidor, e lê: gasto, alcance, cliques e conversões dos anúncios; seguidores, alcance e interações dos posts; e gênero e faixa de idade
          agregados de quem segue. A INEZ não publica, não cria, não muda e não pausa nada nessas contas. O acesso pode ser desligado a qualquer momento em Contas, no painel,
          ou nas configurações do Facebook (Apps e sites).
        </p>

        <h2>5. Onde ficam os dados e por quanto tempo</h2>
        <ul>
          <li>Os dados ficam em servidores da Supabase (banco de dados, região de São Paulo) e da Vercel (site).</li>
          <li>IP: apagado em até 30 dias. Conteúdo dos avisos enviados ao Meta: apagado em até 30 dias.</li>
          <li>Contagens de visitas e plays: enquanto o artista usar a INEZ.</li>
          <li>Contatos de fãs: até você pedir para apagar ou o artista encerrar o uso.</li>
          <li>Dados lidos do Meta: enquanto a conta estiver conectada; ao desconectar, deixamos de ler.</li>
        </ul>

        <h2>6. Seus direitos e como apagar</h2>
        <p>
          Pela LGPD, você pode pedir acesso, correção ou exclusão dos seus dados. Veja como em{" "}
          <a href="/exclusao-de-dados">inez.somosaludica.com/exclusao-de-dados</a> ou escreva para{" "}
          <a href="mailto:privacidade@somosaludica.com">privacidade@somosaludica.com</a>. Respondemos em até 15 dias.
        </p>

        <h2>7. Cookies</h2>
        <p>
          A página do fã usa um cookie próprio (identificador aleatório, 1 ano) e os cookies do Meta (_fbp e _fbc, 90 dias) quando o artista usa o pixel. O painel usa cookies
          de sessão para manter você conectado.
        </p>

        <h2>8. Quem é responsável</h2>
        <p>
          Lúdica Marketing, São Paulo, Brasil. Contato: <a href="mailto:privacidade@somosaludica.com">privacidade@somosaludica.com</a>.
        </p>
      </main>
    </div>
  );
}
