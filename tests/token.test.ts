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

import { conferirConvite, criarConvite } from "../src/lib/convite.ts";

test("convite: vale 7 dias, recusa assinatura mexida", () => {
  const uid = "11111111-2222-3333-4444-555555555555";
  const agora = Date.now();
  const t = criarConvite(uid, agora);
  assert.equal(conferirConvite(t, agora + 3600_000)?.uid, uid);
  assert.equal(conferirConvite(t, agora + 6 * 86400_000)?.uid, uid);
  assert.equal(conferirConvite(t, agora + 8 * 86400_000), null);
  assert.equal(conferirConvite(t.replace(uid, "11111111-2222-3333-4444-555555555556"), agora), null);
  assert.equal(conferirConvite(t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), agora), null);
  assert.equal(conferirConvite("lixo", agora), null);
});
