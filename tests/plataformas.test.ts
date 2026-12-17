import { test } from "node:test";
import assert from "node:assert/strict";
import { urlValida, plataformasVisiveis, playlistValida } from "../src/lib/plataformas.ts";
import { slugDe } from "../src/lib/slug.ts";
import { resultadoDoAnuncio, somarConversoes } from "../src/lib/conversoes.ts";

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

test("conversão = resultado do Meta (evento que o conjunto otimiza)", () => {
  const actions = [
    { action_type: "offsite_conversion.fb_pixel_custom", value: "4544" },
    { action_type: "offsite_conversion.custom.998877", value: "18" },
    { action_type: "link_click", value: "2660" },
  ];
  // campo results do Meta manda
  assert.deepEqual(resultadoDoAnuncio({ actions, results: [{ indicator: "conversions:offsite_conversion.fb_pixel_custom.Ouvir", values: [{ value: "14" }] }] }), { valor: 14, evento: "offsite_conversion.fb_pixel_custom.Ouvir", resultado: 14 });
  // campanha de alcance: não é conversão
  assert.equal(resultadoDoAnuncio({ actions, results: [{ indicator: "reach", values: [{ value: "9327" }] }] }).valor, 0);
  // sem results: conversão personalizada do conjunto
  assert.equal(resultadoDoAnuncio({ actions }, { optimization_goal: "OFFSITE_CONVERSIONS", promoted_object: { custom_conversion_id: "998877" } }).valor, 18);
  // sem results: evento personalizado pelo nome
  assert.equal(resultadoDoAnuncio({ actions, conversions: [{ action_type: "offsite_conversion.fb_pixel_custom.Ouvir", value: "14" }] }, { optimization_goal: "OFFSITE_CONVERSIONS", promoted_object: { custom_event_type: "OTHER", custom_event_str: "Ouvir" } }).valor, 14);
  // sem results: conjunto de alcance
  assert.equal(resultadoDoAnuncio({ actions }, { optimization_goal: "REACH" }).valor, 0);
  // campanha de alcance: não conta conversão, mas guarda o resultado para a tabela
  assert.deepEqual(resultadoDoAnuncio({ actions, results: [{ indicator: "reach", values: [{ value: "9327" }] }] }), { valor: 0, evento: "reach", resultado: 9327 });
  assert.equal(resultadoDoAnuncio({ actions, reach: "500" }, { optimization_goal: "REACH" }).resultado, 500);
});

import { idPlaylistSpotify, linkQueToca, playlistDoDestino } from "../src/lib/playlist.ts";

test("playlist: lê o ID e monta o link que toca a primeira música", () => {
  assert.equal(idPlaylistSpotify("https://open.spotify.com/playlist/3mXSBAhlRHkkQwgtsjTSiy?si=c9472213697f4a95"), "3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(idPlaylistSpotify("https://open.spotify.com/intl-pt/playlist/3mXSBAhlRHkkQwgtsjTSiy"), "3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(idPlaylistSpotify("https://open.spotify.com/track/5X9TSPDCNRuw4eITmgw0bY"), null);
  const u = linkQueToca("5X9TSPDCNRuw4eITmgw0bY", "3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(u, "https://open.spotify.com/track/5X9TSPDCNRuw4eITmgw0bY?context=spotify:playlist:3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(playlistDoDestino(u), "3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(playlistDoDestino("https://open.spotify.com/track/x?context=spotify%3Aplaylist%3A3mXSBAhlRHkkQwgtsjTSiy"), "3mXSBAhlRHkkQwgtsjTSiy");
  assert.equal(playlistDoDestino("https://open.spotify.com/track/5X9TSPDCNRuw4eITmgw0bY"), null);
});

import { nomeOrigem } from "../src/lib/formato.ts";

test("origem: ID de campanha que o Meta põe no link vira nome legível", () => {
  assert.equal(nomeOrigem("ig-120239543758570365", { "120239543758570365": "CNV {Fixo} [Playlist]" }), "anúncio no Instagram · CNV {Fixo} [Playlist]");
  assert.equal(nomeOrigem("fb-120239543758570365"), "anúncio no Facebook · campanha 570365");
  assert.equal(nomeOrigem("sem-origem"), "sem origem (WhatsApp, link copiado)");
  assert.equal(nomeOrigem("vercel"), "vercel");
});
