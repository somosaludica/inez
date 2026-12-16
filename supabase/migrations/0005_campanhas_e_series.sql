-- INEZ 0005 — campanhas (estado e objetivo), resultado de cada anúncio e série por música.
-- Rodar depois da 0004. Pode rodar mais de uma vez sem erro. Testada em Postgres 16 local com o stub de auth.

-- Resultado do Meta em cada anúncio, seja conversão ou não (alcance, cliques, visualizações...).
-- "conversoes" continua só com eventos de conversão; "resultado" guarda o número da coluna Resultados do Gerenciador.
alter table meta_anuncios_dia add column if not exists resultado numeric(14, 2) not null default 0;

-- Estado de cada campanha (ativa, pausada...) e o objetivo, como o Meta informa.
create table if not exists meta_campanhas (
  artista_id uuid not null references artistas(id) on delete cascade,
  campanha_id text not null,
  nome text not null default '',
  estado text not null default '',
  objetivo text not null default '',
  lido_em timestamptz not null default now(),
  primary key (artista_id, campanha_id)
);
alter table meta_campanhas enable row level security;
drop policy if exists campanhas_ver on meta_campanhas;
-- Lê quem pode ver o artista (dono, gestor e o próprio artista). Só o servidor grava.
create policy campanhas_ver on meta_campanhas for select to authenticated using (pode_ver_artista(artista_id));
grant select on meta_campanhas to authenticated;
grant all on meta_campanhas to service_role;

-- Visitas e plays por dia de cada música (link), para comparar músicas no gráfico da Home.
create or replace function painel_serie_links(a uuid, dias int default 28) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  fuso constant text := 'America/Sao_Paulo';
  hoje date := (now() at time zone fuso)::date;
  ini date;
begin
  if not pode_ver_artista(a) then raise exception 'sem permissão'; end if;
  dias := greatest(1, least(coalesce(dias, 28), 400));
  ini := hoje - (dias - 1);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'titulo', l.titulo,
      'serie', (
        select jsonb_agg(jsonb_build_object(
          'd', d::date,
          'visitas', (select count(*) from acessos x where x.link_id = l.id and x.status = 'ok' and x.tipo = 'visita' and (x.criado_em at time zone fuso)::date = d::date),
          'cliques', (select count(*) from acessos x where x.link_id = l.id and x.status = 'ok' and x.tipo = 'clique' and (x.criado_em at time zone fuso)::date = d::date)
        ) order by d)
        from generate_series(ini, hoje, interval '1 day') d
      )
    ) order by l.criado_em desc)
    from (select id, titulo, criado_em from smart_links where artista_id = a order by criado_em desc limit 8) l
  ), '[]'::jsonb);
end $$;
grant execute on function painel_serie_links(uuid, int) to authenticated;
grant execute on function painel_serie_links(uuid, int) to service_role;

-- Todos os anúncios do período, somados por anúncio, com o evento contado, o resultado e o estado da campanha.
-- (painel_resumo traz só os 25 de maior gasto; a tabela da Home precisa de todos para o total fechar.)
create or replace function painel_anuncios(a uuid, dias int default 28) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  fuso constant text := 'America/Sao_Paulo';
  hoje date := (now() at time zone fuso)::date;
  ini date;
begin
  if not pode_ver_artista(a) then raise exception 'sem permissão'; end if;
  dias := greatest(1, least(coalesce(dias, 28), 400));
  ini := hoje - (dias - 1);
  return coalesce((
    select jsonb_agg(x order by (x->>'gasto')::numeric desc) from (
      select jsonb_build_object(
        'id', d.anuncio_id,
        'nome', max(d.anuncio_nome),
        'campanha', max(d.campanha_nome),
        'campanha_id', max(d.campanha_id),
        'estado', coalesce((select c.estado from meta_campanhas c where c.artista_id = a and c.campanha_id = max(d.campanha_id)), ''),
        'gasto', sum(d.gasto),
        'impressoes', sum(d.impressoes),
        'cliques', sum(d.cliques),
        'conversoes', sum(d.conversoes),
        'resultado', sum(d.resultado),
        'evento', coalesce(max(d.evento) filter (where d.evento <> ''), '')
      ) x
      from meta_anuncios_dia d
      where d.artista_id = a and d.data between ini and hoje
      group by d.anuncio_id
    ) q
  ), '[]'::jsonb);
end $$;
grant execute on function painel_anuncios(uuid, int) to authenticated;
grant execute on function painel_anuncios(uuid, int) to service_role;
