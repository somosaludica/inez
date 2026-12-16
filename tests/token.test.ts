import { test } from "node:test";
import assert from "node:assert/strict";

process.env.INEZ_SEGREDO = "x".repeat(40);
const { criarToken, conferirToken } = await import("../src/lib/token.ts");

test("prova da página vale 24 horas e marca a equipe", () => {
  const agora = Date.now();
  const fa = criarToken(false, agora);
  const eq = criarToken(true, agora);
  assert.deepEqual(conferirToken(fa, agora + 1000), { equipe: false });
  assert.deepEqual(conferirToken(eq, agora + 1000), { equipe: true });
  assert.equal(conferirToken(fa, agora + 25 * 3600_000), null);
});

test("prova adulterada não vale", () => {
  const t = criarToken(true);
  assert.equal(conferirToken(t.replace(".1.", ".0.")), null);
  assert.equal(conferirToken("abc"), null);
  assert.equal(conferirToken(""), null);
});
