-- INEZ 0002 — números do painel calculados no banco (um pedido por tela, sem baixar acessos um a um).
-- Rodar depois da 0001. Testada em Postgres 16 local com o stub de auth.

-- Resumo de um artista nos últimos N dias (fuso de São Paulo). Respeita quem pode ver o artista.
create function painel_resumo(a uuid, dias int default 28, ate date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  fuso constant text := 'America/Sao_Paulo';
  hoje date := least(coalesce(ate, (now() at time zone fuso)::date), (now() at time zone fuso)::date);
  ini date;
  desde timestamptz;
  fim timestamptz;
  r jsonb;
begin
  if not pode_ver_artista(a) then raise exception 'sem permissão'; end if;
  dias := greatest(1, least(coalesce(dias, 28), 400));
  ini := hoje - (dias - 1);
  desde := (ini::timestamp at time zone fuso);
  fim := ((hoje + 1)::timestamp at time zone fuso);

  with ac as (
    select * from acessos where artista_id = a and criado_em >= desde and criado_em < fim
  ), ok as (
    select * from ac where status = 'ok'
  ), dia as (
    select d::date as d from generate_series(ini, hoje, interval '1 day') d
  ), ads as (
    select * from meta_anuncios_dia where artista_id = a and data between ini and hoje
  )
  select jsonb_build_object(
    'dias', dias,
    'de', ini,
    'ate', hoje,
    'visitas', (select count(*) from ok where tipo = 'visita'),
    'cliques', (select count(*) from ok where tipo = 'clique'),
    'cliques_pagos', (select count(*) from ok where tipo = 'clique' and pago),
    'contatos', (select count(*) from ok where tipo = 'contato'),
    'playlist', (select count(*) from ok where tipo = 'playlist'),
    'visitantes', (select count(distinct visitante) from ok where tipo = 'visita'),
    'barrados', (select count(*) from ac where status = 'barrado' and motivo <> 'equipe'),
    'motivos', coalesce((select jsonb_object_agg(motivo, n) from (
        select motivo, count(*) n from ac where status = 'barrado' and motivo <> 'equipe' group by motivo) m), '{}'::jsonb),
    'serie', (select jsonb_agg(jsonb_build_object(
        'd', dia.d,
        'visitas', (select count(*) from ok where tipo = 'visita' and (criado_em at time zone fuso)::date = dia.d),
        'cliques', (select count(*) from ok where tipo = 'clique' and (criado_em at time zone fuso)::date = dia.d),
        'gasto', coalesce((select sum(gasto) from ads where data = dia.d), 0),
        'conversoes', coalesce((select sum(conversoes) from ads where data = dia.d), 0)
      ) order by dia.d) from dia),
    'origens', coalesce((select jsonb_agg(x order by x->>'cliques' desc) from (
        select jsonb_build_object('origem', origem,
          'visitas', count(*) filter (where tipo = 'visita'),
          'cliques', count(*) filter (where tipo = 'clique'),
          'pago', bool_or(pago)) x
        from ok group by origem order by count(*) filter (where tipo = 'clique') desc, count(*) desc limit 10) o), '[]'::jsonb),
    'plataformas', coalesce((select jsonb_agg(jsonb_build_object('plataforma', plataforma, 'n', n) order by n desc) from (
        select plataforma, count(*) n from ok where tipo = 'clique' group by plataforma) p), '[]'::jsonb),
    'paises', coalesce((select jsonb_agg(jsonb_build_object('pais', pais, 'n', n) order by n desc) from (
        select pais, count(*) n from ok where tipo = 'visita' and pais <> '' group by pais order by n desc limit 12) p), '[]'::jsonb),
    'estados', coalesce((select jsonb_agg(jsonb_build_object('estado', estado, 'n', n) order by n desc) from (
        select estado, count(*) n from ok where tipo = 'visita' and pais = 'BR' and estado <> '' group by estado) p), '[]'::jsonb),
    'cidades', coalesce((select jsonb_agg(jsonb_build_object('cidade', cidade, 'pais', pais, 'n', n) order by n desc) from (
        select cidade, pais, count(*) n from ok where tipo = 'visita' and cidade <> '' group by cidade, pais order by n desc limit 10) p), '[]'::jsonb),
    'aparelhos', coalesce((select jsonb_object_agg(aparelho, n) from (
        select aparelho, count(*) n from ok where tipo = 'visita' and aparelho <> '' group by aparelho) p), '{}'::jsonb),
    'apps', coalesce((select jsonb_object_agg(app, n) from (
        select app, count(*) n from ok where tipo = 'visita' and app <> '' group by app) p), '{}'::jsonb),
    'links', coalesce((select jsonb_agg(x order by (x->>'cliques')::int desc) from (
        select jsonb_build_object('id', l.id, 'titulo', l.titulo, 'slug', l.slug, 'no_ar', l.no_ar,
          'visitas', (select count(*) from ok where link_id = l.id and tipo = 'visita'),
          'cliques', (select count(*) from ok where link_id = l.id and tipo = 'clique')) x
        from smart_links l where l.artista_id = a) q), '[]'::jsonb),
    'meta', jsonb_build_object(
      'gasto_mes', coalesce((select sum(gasto) from meta_anuncios_dia where artista_id = a and data between date_trunc('month', hoje)::date and hoje), 0),
      'gasto', coalesce((select sum(gasto) from ads), 0),
      'conversoes', coalesce((select sum(conversoes) from ads), 0),
      'impressoes', coalesce((select sum(impressoes) from ads), 0),
      'cliques', coalesce((select sum(cliques) from ads), 0),
      'lido_em', (select max(lido_em) from meta_anuncios_dia where artista_id = a),
      'anuncios', coalesce((select jsonb_agg(x order by (x->>'gasto')::numeric desc) from (
          select jsonb_build_object('id', anuncio_id, 'nome', max(anuncio_nome), 'campanha', max(campanha_nome),
            'gasto', sum(gasto), 'impressoes', sum(impressoes), 'cliques', sum(cliques), 'conversoes', sum(conversoes),
            'dias', count(distinct data) filter (where gasto > 0)) x
          from ads group by anuncio_id order by sum(gasto) desc limit 25) q), '[]'::jsonb)
    ),
    'ig', jsonb_build_object(
      'seguidores', (select seguidores from ig_conta_dia where artista_id = a and seguidores is not null and data <= hoje order by data desc limit 1),
      'seguidores_antes', (select seguidores from ig_conta_dia where artista_id = a and seguidores is not null and data <= ini order by data desc limit 1),
      'alcance', coalesce((select sum(alcance) from ig_conta_dia where artista_id = a and data between ini and hoje), 0),
      'top', (select jsonb_build_object('id', midia_id, 'formato', formato, 'legenda', left(legenda, 140), 'link', link,
                'miniatura', miniatura_url, 'alcance', alcance, 'curtidas', curtidas, 'comentarios', comentarios,
                'salvos', salvos, 'compartilhamentos', compartilhamentos, 'publicado_em', publicado_em)
              from ig_posts where artista_id = a and publicado_em >= desde and publicado_em < fim order by alcance desc nulls last limit 1)
    ),
    'fas', (select count(*) from fas where artista_id = a),
    'fas_periodo', (select count(*) from fas where artista_id = a and criado_em >= desde and criado_em < fim),
    'filtro', (select jsonb_build_object('ligado', ar.filtro_ligado,
        'desde', (select max(em) from filtro_historico where artista_id = a)) from artistas ar where ar.id = a)
  ) into r;
  return r;
end;
$$;

-- Estado dos links (o detector): última checagem de cada link do artista.
create function painel_checagens(a uuid) returns table (link_id uuid, ok boolean, http int, ms int, erro text, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (c.link_id) c.link_id, c.ok, c.http, c.ms, c.erro, c.criado_em
  from checagens c join smart_links l on l.id = c.link_id
  where l.artista_id = a and pode_ver_artista(a)
  order by c.link_id, c.criado_em desc;
$$;

-- O projeto aplica privilégios padrão a anon em objetos novos: tirar de novo.
revoke all on function painel_resumo(uuid, int, date), painel_checagens(uuid) from anon, public;
grant execute on function painel_resumo(uuid, int, date), painel_checagens(uuid) to authenticated, service_role;

-- Gênero e idade dos seguidores do Instagram (como o Meta entrega: faixa → quantidade).
create table ig_demografia (
  artista_id uuid not null references artistas(id) on delete cascade,
  recorte text not null check (recorte in ('idade', 'genero', 'cidade', 'pais')),
  chave text not null,
  valor bigint not null default 0,
  lido_em timestamptz not null default now(),
  primary key (artista_id, recorte, chave)
);
alter table ig_demografia enable row level security;
create policy ig_demo_ver on ig_demografia for select to authenticated using (pode_ver_artista(artista_id));
revoke all on ig_demografia from anon;
grant select on ig_demografia to authenticated;
grant all on ig_demografia to service_role;

-- Ad set → artista: o anúncio entra no painel do artista quando otimiza para o pixel dele (lido do Meta, nada é escrito nas campanhas).
alter table meta_anuncios_dia add column conjunto_id text not null default '';
