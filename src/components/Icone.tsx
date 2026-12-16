/** Ícones de traço simples (desenhados para a INEZ, sem marcas de terceiros). */
const P: Record<string, string> = {
  home: "M3 10l7-6 7 6v7H3z",
  musicas: "M8 15.5V5l8-2v10.5M8 15.5a2.2 2.2 0 11-4.4 0 2.2 2.2 0 014.4 0zM16 13.5a2.2 2.2 0 11-4.4 0 2.2 2.2 0 014.4 0z",
  conteudo: "M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z",
  publico: "M10 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 18c0-3.3 3-5.5 7-5.5s7 2.2 7 5.5",
  fas: "M10 17s-6.5-4-6.5-8.5A3.5 3.5 0 0110 6a3.5 3.5 0 016.5 2.5C16.5 13 10 17 10 17z",
  contas: "M8.6 11.4a3.4 3.4 0 004.8 0l3-3a3.4 3.4 0 00-4.8-4.8l-1 1M11.4 8.6a3.4 3.4 0 00-4.8 0l-3 3a3.4 3.4 0 004.8 4.8l1-1",
  equipe: "M7 9.5a3 3 0 100-6 3 3 0 000 6zM1.5 17c0-2.8 2.4-4.6 5.5-4.6s5.5 1.8 5.5 4.6M13.5 9.5a2.6 2.6 0 000-5.2M15 12.6c2 .5 3.5 2 3.5 4.4",
  ajustes: "M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8",
  relatorio: "M5 2h6l4 4v12H5zM11 2v4h4M8 10h4M8 13h4",
  tema: "M10 3a7 7 0 100 14 7 7 0 000-14zM10 3v14",
  seta: "M6 14l8-8M7 6h7v7",
  sair: "M8 4H4v12h4M12 6l4 4-4 4M16 10H8",
};

export function Icone({ nome, tamanho = 20 }: { nome: keyof typeof P | string; tamanho?: number }) {
  return (
    <svg aria-hidden="true" width={tamanho} height={tamanho} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      <path d={P[nome] ?? ""} />
    </svg>
  );
}
