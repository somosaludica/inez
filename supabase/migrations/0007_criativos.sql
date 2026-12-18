-- INEZ 0007 — anúncios do Meta com estado (ativo, pausado...) e miniatura do criativo.
-- Rodar depois da 0006. Pode rodar mais de uma vez sem erro. Testada em Postgres 16 local com o stub de auth.
-- Só leitura do que o Meta informa: a INEZ não escreve nada nas campanhas.

create table if not exists meta_anuncios (
  artista_id uuid not null references artistas(id) on delete cascade,
  anuncio_id text not null,
  nome text not null default '',
  estado text not null default '',          -- effective_status do Meta (ACTIVE, PAUSED, CAMPAIGN_PAUSED...)
  miniatura_url text,                       -- miniatura do criativo; o endereço vence e é renovado a cada leitura
  link text not null default '',            -- o post no Instagram, quando o anúncio usa um post
  formato text not null default '',
  lido_em timestamptz not null default now(),
  primary key (artista_id, anuncio_id)
);
alter table meta_anuncios enable row level security;
drop policy if exists anuncios_ver on meta_anuncios;
-- Lê quem pode ver o artista (dono, gestor e o próprio artista). Só o servidor grava.
create policy anuncios_ver on meta_anuncios for select to authenticated using (pode_ver_artista(artista_id));
revoke all on meta_anuncios from anon;
grant select on meta_anuncios to authenticated;
grant all on meta_anuncios to service_role;
