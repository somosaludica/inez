/** Aparece na hora em que a pessoa troca de página, enquanto os dados chegam. */
export default function Carregando() {
  return (
    <div className="esqueleto" role="status" aria-live="polite">
      <span className="esconder">Carregando…</span>
      <div className="esqueleto__titulo" />
      <div className="linha" style={{ marginTop: 20 }}>
        <div className="esqueleto__bloco" style={{ flex: "7 1 320px", minHeight: 220 }} />
        <div className="esqueleto__bloco" style={{ flex: "5 1 300px", minHeight: 220 }} />
      </div>
      <div className="linha">
        <div className="esqueleto__bloco" />
        <div className="esqueleto__bloco" />
        <div className="esqueleto__bloco" />
      </div>
    </div>
  );
}
