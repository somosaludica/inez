"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "./Icone";

const ITENS = [
  { nome: "Home", href: "/painel", icone: "home" },
  { nome: "Músicas", href: "/painel/musicas", icone: "musicas" },
  { nome: "Conteúdo", href: "/painel/conteudo", icone: "conteudo" },
  { nome: "Público", href: "/painel/publico", icone: "publico" },
  { nome: "Fãs", href: "/painel/fas", icone: "fas" },
  { nome: "Contas", href: "/painel/contas", icone: "contas" },
];

export function Trilho() {
  const caminho = usePathname();
  return (
    <nav className="trilho" aria-label="Seções">
      {ITENS.map((i) => {
        const ativo = i.href === "/painel" ? caminho === "/painel" : caminho.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}>
            <span className="trilho__bola">
              <Icone nome={i.icone} />
            </span>
            {i.nome}
          </Link>
        );
      })}
    </nav>
  );
}
