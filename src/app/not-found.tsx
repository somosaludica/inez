import "./painel.css";

export default function NaoAchei() {
  return (
    <div className="inez">
      <main className="entrada">
        <div className="entrada__caixa vidro">
          <p className="marca" style={{ margin: 0 }}>
            <span className="marca__ponto" aria-hidden="true" />
            <span className="marca__nome">INEZ</span>
          <span className="marca__por">powered by lúdica</span>
          </p>
          <h1>Essa página não existe.</h1>
          <p className="rotulo">O link pode ter mudado ou saído do ar. Confira com quem te mandou.</p>
        </div>
      </main>
    </div>
  );
}
