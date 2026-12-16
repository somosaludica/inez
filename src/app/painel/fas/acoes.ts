"use server";

import { revalidatePath } from "next/cache";
import { sessaoComArtista, PODE } from "@/lib/sessao";

export async function apagarFa(form: FormData) {
  const s = await sessaoComArtista();
  if (!PODE.apagarFa(s.papel)) return;
  await s.supabase.rpc("apagar_fa", { f: String(form.get("id") ?? "") });
  revalidatePath("/painel/fas");
}
