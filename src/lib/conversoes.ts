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
export function resultadoDoAnuncio(
  l: { results?: ResultadoMeta[]; actions?: Acao[]; conversions?: Acao[]; reach?: string; impressions?: string },
  conjunto?: Conjunto,
): { valor: number; evento: string; resultado: number } {
  const r = l.results?.[0];
  if (r?.indicator) {
    const ind = r.indicator;
    const ehConversao = /offsite_conversion|onsite_conversion|lead|purchase|omni_/.test(ind);
    // O primeiro valor é o da janela de atribuição padrão do conjunto (os outros, quando vêm, são recortes da mesma conta).
    const valor = Number(r.values?.[0]?.value) || 0;
    return { valor: ehConversao ? valor : 0, evento: ind.replace(/^(actions|conversions):/, ""), resultado: valor };
  }
  const po = conjunto?.promoted_object;
  const meta = conjunto?.optimization_goal;
  if (meta && meta !== "OFFSITE_CONVERSIONS") {
    // Campanha que não é de conversão: o resultado é a própria meta (alcance, cliques, engajamento...).
    const porMeta: Record<string, number> = {
      REACH: Number(l.reach) || 0,
      IMPRESSIONS: Number(l.impressions) || 0,
      LINK_CLICKS: valorDe(l.actions, "link_click"),
      LANDING_PAGE_VIEWS: valorDe(l.actions, "landing_page_view"),
      POST_ENGAGEMENT: valorDe(l.actions, "post_engagement"),
      THRUPLAY: valorDe(l.actions, "video_view"),
    };
    return { valor: 0, evento: meta.toLowerCase(), resultado: porMeta[meta] ?? 0 };
  }
  const conv = (valor: number, evento: string) => ({ valor, evento, resultado: valor });
  if (po?.custom_conversion_id) {
    const tipo = `offsite_conversion.custom.${po.custom_conversion_id}`;
    return conv(valorDe(l.actions, tipo) || valorDe(l.conversions, tipo), tipo);
  }
  if (po?.custom_event_str) {
    const tipo = `offsite_conversion.fb_pixel_custom.${po.custom_event_str}`;
    const pelaLista = (l.conversions ?? []).find((x) => x.action_type === tipo);
    if (pelaLista) return conv(Number(pelaLista.value) || 0, po.custom_event_str);
    // O Meta não separou por nome: sobra o total de eventos personalizados (pode contar a mais).
    return conv(valorDe(l.actions, "offsite_conversion.fb_pixel_custom"), `${po.custom_event_str} (total de eventos personalizados)`);
  }
  if (po?.custom_event_type && po.custom_event_type !== "OTHER") {
    return conv(valorDe(l.actions, `offsite_conversion.fb_pixel_${po.custom_event_type.toLowerCase()}`), po.custom_event_type.toLowerCase());
  }
  return conv(somarConversoes(l.actions), "eventos do pixel");
}
