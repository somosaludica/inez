import { test } from "node:test";
import assert from "node:assert/strict";
import { melhoresCriativos, variacaoSeguidores } from "../src/lib/home.ts";

test("seguidores: com leitura de antes do período, compara com ela", () => {
  const l = [{ data: "2026-11-10", seguidores: 100 }, { data: "2026-12-01", seguidores: 130 }, { data: "2026-12-18", seguidores: 150 }];
  assert.deepEqual(variacaoSeguidores(l, "2026-11-21", "2026-12-18"), { tipo: "periodo", ganho: 50 });
});
test("seguidores: sem leitura de antes, usa a primeira dentro do período", () => {
  const l = [{ data: "2026-12-16", seguidores: 63100 }, { data: "2026-12-17", seguidores: 63120 }, { data: "2026-12-18", seguidores: 63141 }];
  assert.deepEqual(variacaoSeguidores(l, "2026-11-21", "2026-12-18"), { tipo: "desde", ganho: 41, desde: "2026-12-16" });
});
test("seguidores: hoje compara com ontem, não com a leitura de hoje", () => {
  const l = [{ data: "2026-12-17", seguidores: 63120 }, { data: "2026-12-18", seguidores: 63141 }];
  assert.deepEqual(variacaoSeguidores(l, "2026-12-18", "2026-12-18"), { tipo: "periodo", ganho: 21 });
});
test("seguidores: uma leitura só não tem variação; nenhuma, nada", () => {
  assert.deepEqual(variacaoSeguidores([{ data: "2026-12-18", seguidores: 10 }], "2026-12-01", "2026-12-18"), { tipo: "primeira", desde: "2026-12-18" });
  assert.equal(variacaoSeguidores([{ data: "2026-12-18", seguidores: null }], "2026-12-01", "2026-12-18"), null);
});
test("seguidores: leitura depois do fim do período não entra", () => {
  const l = [{ data: "2026-12-01", seguidores: 100 }, { data: "2026-12-10", seguidores: 120 }, { data: "2026-12-18", seguidores: 200 }];
  assert.deepEqual(variacaoSeguidores(l, "2026-12-05", "2026-12-10"), { tipo: "periodo", ganho: 20 });
});
test("criativos: conversão vem antes de alcance, sem gasto fica fora, empate vai para o mais barato", () => {
  const a = (id: string, gasto: number, conversoes: number, resultado: number) => ({ id, gasto, impressoes: 0, cliques: 0, conversoes, resultado });
  const r = melhoresCriativos([a("alcance", 10, 0, 9000), a("caro", 30, 8, 8), a("barato", 10, 8, 8), a("top", 20, 12, 12), a("parado", 0, 5, 5), a("nada", 5, 0, 0)]);
  assert.deepEqual(r.map((x) => x.id), ["top", "barato", "caro", "alcance"]);
});
