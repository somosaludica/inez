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
