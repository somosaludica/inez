import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave secreta: SÓ no servidor (página do fã, avisos ao Meta, cron, convites).
 * A chave fica em SUPABASE_SECRET_KEY na Vercel, nunca no código nem no navegador.
 * Ignora as regras de acesso (RLS): toda função que usa este cliente confere a permissão antes.
 */
export function adminClient() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error("SUPABASE_SECRET_KEY ausente");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
