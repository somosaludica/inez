import { test } from "node:test";
import assert from "node:assert/strict";
import { detectarContexto, motivoPeloNavegador, mascararIp, origemFinal, appDeOrigem, hostDeReferencia, limparEid } from "../src/lib/acesso.ts";

const q = (s: string) => new URLSearchParams(s);
const IPHONE_IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.30.109";

test("origem vem do próprio endereço, sem o artista marcar nada", () => {
  assert.deepEqual(detectarContexto(q("fbclid=abc")), { origem: "meta", pago: true, campanha: "", anuncio: "" });
  assert.equal(detectarContexto(q("utm_source=instagram&utm_medium=social")).origem, "instagram");
  assert.equal(detectarContexto(q("utm_source=ig&utm_campaign=Lançamento Março")).origem, "ig-lancamento-marco");
  assert.equal(detectarContexto(q("src=bio")).origem, "bio");
  assert.equal(detectarContexto(q("")).origem, "direto");
  assert.equal(detectarContexto(q("fbclid=x&utm_medium=organic")).pago, false);
  assert.equal(detectarContexto(q("utm_source=meta&utm_medium=paid_social")).pago, true);
});

test("sem origem na URL, o app onde a página abriu diz de onde veio", () => {
  const ctx = detectarContexto(q(""));
  assert.equal(origemFinal(ctx, appDeOrigem(IPHONE_IG), ""), "instagram");
  assert.equal(origemFinal(ctx, "navegador", ""), "sem-origem");
  assert.equal(origemFinal(ctx, "navegador", "linktr.ee"), "linktr");
});

test("robôs e pré-visualizações são reconhecidos", () => {
  assert.equal(motivoPeloNavegador(""), "robo");
  assert.equal(motivoPeloNavegador("facebookexternalhit/1.1"), "previa");
  assert.equal(motivoPeloNavegador("WhatsApp/2.23.20.0"), "previa");
  assert.equal(motivoPeloNavegador("Mozilla/5.0 HeadlessChrome/120"), "robo");
  assert.equal(motivoPeloNavegador("python-requests/2.31"), "robo");
  assert.equal(motivoPeloNavegador(IPHONE_IG), "");
});

test("IP aparece só pela metade", () => {
  assert.equal(mascararIp("177.32.10.4"), "177.32.•••.•••");
  assert.equal(mascararIp("2804:14c:65a1::1"), "2804:14c:•••");
  assert.equal(mascararIp(""), "");
});

test("referência ignora o próprio site e limpa www", () => {
  assert.equal(hostDeReferencia("https://l.instagram.com/?u=x", "inez.somosaludica.com"), "instagram.com");
  assert.equal(hostDeReferencia("https://inez.somosaludica.com/a/b", "inez.somosaludica.com"), "");
  assert.equal(hostDeReferencia("não é url", "x"), "");
});

test("event_id só com caracteres seguros", () => {
  assert.equal(limparEid("pv.abc123<script>"), "pv.abc123script");
});
