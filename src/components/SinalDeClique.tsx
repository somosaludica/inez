"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useFormStatus } from "react-dom";

/**
 * Resposta imediata ao clique: barra no topo e o link clicado marcado até a página nova chegar.
 * Vale para qualquer link interno do painel, sem precisar mexer em cada um.
 */
export function SinalDeClique() {
  const caminho = usePathname();
  const busca = useSearchParams();
  const [indo, setIndo] = useState(false);

  useEffect(() => {
    setIndo(false);
    document.querySelectorAll("[data-indo]").forEach((e) => e.removeAttribute("data-indo"));
  }, [caminho, busca]);

  useEffect(() => {
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const aoClicar = (ev: MouseEvent) => {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      const a = (ev.target as Element | null)?.closest?.("a");
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      if (!href.startsWith("/") || a.target === "_blank" || a.hasAttribute("download") || href.startsWith("/api/painel")) return;
      if (href === window.location.pathname + window.location.search) return;
      a.setAttribute("data-indo", "");
      setIndo(true);
      clearTimeout(relogio);
      // Segurança: se a navegação não acontecer (download, erro), o sinal some sozinho.
      relogio = setTimeout(() => {
        setIndo(false);
        a.removeAttribute("data-indo");
      }, 12_000);
    };
    document.addEventListener("click", aoClicar);
    return () => {
      document.removeEventListener("click", aoClicar);
      clearTimeout(relogio);
    };
  }, []);

  return <div className="barra-topo" data-ativa={indo ? "" : undefined} role="progressbar" aria-hidden={!indo} aria-label="Carregando" />;
}

/** Botão de formulário do servidor que mostra que o clique foi recebido. */
export function BotaoForm({ children, className, ...resto }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined} {...resto}>
      {children}
    </button>
  );
}
