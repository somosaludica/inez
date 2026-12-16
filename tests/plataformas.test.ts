import { test } from "node:test";
import assert from "node:assert/strict";
import { urlValida, plataformasVisiveis, playlistValida } from "../src/lib/plataformas.ts";
import { slugDe } from "../src/lib/slug.ts";
import { somarConversoes } from "../src/lib/conversoes.ts";

test("só aceita endereço https da própria plataforma", () => {
  assert.equal(urlValida("spotify", "https://open.spotify.com/track/123"), true);
  assert.equal(urlValida("spotify", "http://open.spotify.com/track/123"), false);
  assert.equal(urlValida("spotify", "https://evil.com/open.spotify.com"), false);
  assert.equal(urlValida("apple-music", "https://music.apple.com/br/album/x/1?i=2"), true);
  assert.equal(urlValida("youtube", "https://youtu.be/abc"), true);
  assert.equal(playlistValida("https://open.spotify.com/playlist/xyz"), true);
  assert.equal(playlistValida("https://exemplo.com"), false);
});

test("página mostra só plataformas ativas e válidas", () => {
  const v = plataformasVisiveis([
    { chave: "spotify", url: "https://open.spotify.com/track/1", ativo: true },
    { chave: "deezer", url: "", ativo: true },
    { chave: "tidal", url: "https://tidal.com/track/1", ativo: false },
    { chave: "inventada", url: "https://x.com", ativo: true },
  ]);
  assert.deepEqual(v.map((p) => p.chave), ["spotify"]);
});

test("endereço amigável", () => {
  assert.equal(slugDe("Nem Lá, Nem Cá"), "nem-la-nem-ca");
  assert.equal(slugDe("  ¿Qué?  "), "que");
});

test("conversões: eventos do pixel, como o Meta atribui", () => {
  assert.equal(
    somarConversoes([
      { action_type: "offsite_conversion.fb_pixel_custom", value: "12" },
      { action_type: "offsite_conversion.custom.998877", value: "3" },
      { action_type: "link_click", value: "40" },
      { action_type: "landing_page_view", value: "30" },
    ]),
    12,
  );
  assert.equal(somarConversoes(undefined), 0);
});
