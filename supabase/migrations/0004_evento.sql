-- 0004: nome do evento contado como conversão em cada anúncio (aparece na tabela de anúncios da Home).
-- Pode rodar mais de uma vez sem erro.
alter table meta_anuncios_dia add column if not exists evento text not null default '';
