/**
 * Conversões como o Meta atribui: os eventos do pixel que a INEZ manda (Ouvir e SeguirPlaylist chegam como
 * evento personalizado; Lead como lead do pixel). Conversões personalizadas (offsite_conversion.custom.*)
 * ficam de fora porque repetem os mesmos eventos e contariam em dobro. Todas as ações ficam guardadas em "acoes".
 */
export function somarConversoes(acoes: { action_type: string; value: string }[] | undefined): number {
  let total = 0;
  for (const a of acoes ?? []) {
    if (a.action_type === "offsite_conversion.fb_pixel_custom" || a.action_type === "offsite_conversion.fb_pixel_lead") total += Number(a.value) || 0;
  }
  return total;
}

type Acao = { action_type: string; value: string };
export type ResultadoMeta = { indicator?: string; values?: { value?: string }[] };
export type Conjunto = { optimization_goal?: string; promoted_object?: { pixel_id?: string; custom_event_type?: string; custom_event_str?: string; custom_conversion_id?: string } };

const valorDe = (lista: Acao[] | undefined, tipo: string) => Number((lista ?? []).find((a) => a.action_type === tipo)?.value) || 0;

/**
 * Conversão de um anúncio = o RESULTADO do Meta: o evento para o qual o conjunto de anúncios otimiza
 * (decisão do Bob, 16/12). Campanha de alcance, clique ou visualização não tem conversão: conta 0.
 * 1º: o campo "results" do Meta, que é a coluna Resultados do Gerenciador.
 * 2º (se o Meta não mandar "results"): acha o evento pelo conjunto (conversão personalizada, evento
 *    personalizado pelo nome, ou evento padrão do pixel).
 * Devolve também o nome do evento, para a tela mostrar o que foi contado.
 */
export function resultadoDoAnuncio(l: { results?: ResultadoMeta[]; actions?: Acao[]; conversions?: Acao[] }, conjunto?: Conjunto): { valor: number; evento: string } {
  const r = l.results?.[0];
  if (r?.indicator) {
    const ind = r.indicator;
    const ehConversao = /offsite_conversion|onsite_conversion|lead|purchase|omni_/.test(ind);
    // O primeiro valor é o da janela de atribuição padrão do conjunto (os outros, quando vêm, são recortes da mesma conta).
    const valor = Number(r.values?.[0]?.value) || 0;
    return { valor: ehConversao ? valor : 0, evento: ind.replace(/^(actions|conversions):/, "") };
  }
  const po = conjunto?.promoted_object;
  if (conjunto?.optimization_goal && conjunto.optimization_goal !== "OFFSITE_CONVERSIONS") return { valor: 0, evento: conjunto.optimization_goal.toLowerCase() };
  if (po?.custom_conversion_id) {
    const tipo = `offsite_conversion.custom.${po.custom_conversion_id}`;
    return { valor: valorDe(l.actions, tipo) || valorDe(l.conversions, tipo), evento: tipo };
  }
  if (po?.custom_event_str) {
    const tipo = `offsite_conversion.fb_pixel_custom.${po.custom_event_str}`;
    const pelaLista = (l.conversions ?? []).find((a) => a.action_type === tipo);
    if (pelaLista) return { valor: Number(pelaLista.value) || 0, evento: po.custom_event_str };
    // O Meta não separou por nome: sobra o total de eventos personalizados (pode contar a mais).
    return { valor: valorDe(l.actions, "offsite_conversion.fb_pixel_custom"), evento: `${po.custom_event_str} (total de eventos personalizados)` };
  }
  if (po?.custom_event_type && po.custom_event_type !== "OTHER") {
    const tipo = `offsite_conversion.fb_pixel_${po.custom_event_type.toLowerCase()}`;
    return { valor: valorDe(l.actions, tipo), evento: po.custom_event_type.toLowerCase() };
  }
  return { valor: somarConversoes(l.actions), evento: "eventos do pixel" };
}
