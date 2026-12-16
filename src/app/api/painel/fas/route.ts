import { NextResponse } from "next/server";
import { sessaoComArtista, PODE } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const celula = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmula ao abrir no Excel
  return `"${s.replace(/"/g, '""')}"`;
};

/** Planilha (CSV) dos fãs do artista aberto. Dono e o próprio artista. A regra também está no banco (RLS). */
export async function GET() {
  const s = await sessaoComArtista();
  if (!PODE.exportarFas(s.papel)) return new NextResponse("sem permissão", { status: 403 });
  const { data, error } = await s.supabase
    .from("fas")
    .select("email, whatsapp, nome, origem, cidade, consentimento, consentiu_em, smart_links(titulo)")
    .eq("artista_id", s.atual.id)
    .order("criado_em");
  if (error) return new NextResponse("erro ao ler", { status: 500 });
  const linhas = [["email", "whatsapp", "nome", "musica", "origem", "cidade", "consentimento", "consentiu_em"].join(",")];
  for (const f of data ?? []) {
    const l = f.smart_links as unknown as { titulo?: string } | null;
    linhas.push([f.email, f.whatsapp, f.nome, l?.titulo, f.origem, f.cidade, f.consentimento, f.consentiu_em].map(celula).join(","));
  }
  const nome = `fas-${s.atual.slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse("﻿" + linhas.join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${nome}"`, "cache-control": "no-store" },
  });
}
