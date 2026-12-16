"use client";

import { useEffect } from "react";

/** Barra do deck: abre o diálogo de impressão sozinho (Salvar como PDF) quando fontes e imagens carregam. */
export function Imprimir() {
  useEffect(() => {
    let feito = false;
    const ir = () => {
      if (feito) return;
      feito = true;
      setTimeout(() => window.print(), 400);
    };
    document.fonts.ready.then(() => (document.readyState === "complete" ? ir() : window.addEventListener("load", ir, { once: true })));
  }, []);
  return (
    <div className="deck__barra">
      <span>No diálogo, escolha &quot;Salvar como PDF&quot;. Tamanho e margens já estão certos.</span>
      <button type="button" onClick={() => window.print()}>
        Salvar PDF
      </button>
    </div>
  );
}
