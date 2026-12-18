/** Contas da Home que não dependem de banco nem de tela (testadas em tests/home.test.ts). */

export type LeituraSeguidores = { data: string; seguidores: number | null };
export type VariacaoSeguidores =
  | { tipo: "periodo"; ganho: number }
  /** Sem leitura de antes do período: compara com a primeira leitura que existe dentro dele. */
  | { tipo: "desde"; ganho: number; desde: string }
  /** Só uma leitura até agora: ainda não há com o que comparar. */
  | { tipo: "primeira"; desde: string }
  | null;

/**
 * Quanto os seguidores mudaram no período [ini, ate].
 * A base é a última leitura de antes do período; se a INEZ começou a ler depois, vale a primeira leitura dentro dele.
 */
export function variacaoSeguidores(leituras: LeituraSeguidores[], ini: string, ate: string): VariacaoSeguidores {
  const validas = leituras.filter((l) => l.seguidores != null && l.data <= ate).sort((a, b) => a.data.localeCompare(b.data));
  const atual = validas[validas.length - 1];
  if (!atual) return null;
  const antes = validas.filter((l) => l.data < ini).pop();
  if (antes) return { tipo: "periodo", ganho: atual.seguidores! - antes.seguidores! };
  const primeira = validas[0];
  if (primeira.data < atual.data) return { tipo: "desde", ganho: atual.seguidores! - primeira.seguidores!, desde: primeira.data };
  return { tipo: "primeira", desde: primeira.data };
}

export type AnuncioPeriodo = { id: string; gasto: number; impressoes: number; cliques: number; conversoes: number; resultado: number };

/**
 * Criativos que mais renderam: primeiro os de conversão (mais conversões; no empate, o mais barato por conversão),
 * depois os de outros objetivos (alcance, cliques...) pelo resultado. Anúncio sem gasto no período fica de fora.
 */
export function melhoresCriativos<T extends AnuncioPeriodo>(anuncios: T[], quantos = 10): T[] {
  const custo = (a: T, r: number) => (r > 0 ? a.gasto / r : Number.POSITIVE_INFINITY);
  const comGasto = anuncios.filter((a) => a.gasto > 0);
  const conv = comGasto.filter((a) => a.conversoes > 0).sort((a, b) => b.conversoes - a.conversoes || custo(a, a.conversoes) - custo(b, b.conversoes));
  const outros = comGasto.filter((a) => !(a.conversoes > 0) && a.resultado > 0).sort((a, b) => b.resultado - a.resultado || custo(a, a.resultado) - custo(b, b.resultado));
  return [...conv, ...outros].slice(0, quantos);
}
