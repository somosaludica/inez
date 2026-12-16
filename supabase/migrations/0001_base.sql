-- INEZ · esquema base (fase 1)
-- Rodar no SQL Editor do Supabase, uma vez, num projeto novo.
-- Regras de acesso (decisão do Bob, 15/12/2026):
--   dono    : tudo
--   gestor  : vê tudo; filtro de robôs, anúncios, conexão com o Meta, smart links e relatórios. Não vê a lista de fãs.
--   artista : vê o próprio artista; conecta as próprias redes, gera relatório e exporta a lista de fãs.
-- Tudo garantido aqui no banco (RLS), nunca só na tela.

create extension if not exists pgcrypto;

-- ============ Tipos ============
create type papel as enum ('dono', 'gestor', 'artista');
create type tipo_acesso as enum ('visita', 'clique', 'contato', 'playlist');
create type status_acesso as enum ('ok', 'barrado');
create type rede as enum ('meta_ads', 'instagram', 'youtube', 'tiktok', 'spotify');
create type estado_conexao as enum ('conectada', 'aguardando', 'expirada', 'erro', 'desconectada');
create type estado_envio as enum ('pendente', 'enviado', 'erro', 'descartado');

-- ============ Contas, pessoas e papéis ============
create table contas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  -- "Testar como fã": até esta hora, os acessos desta pessoa contam como de um fã comum.
  testar_como_fa_ate timestamptz,
  criado_em timestamptz not null default now()
);

create table artistas (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references contas(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nome text not null,
  chamar_como text not null default '',
  pronome text not null default 'ela' check (pronome in ('ela', 'ele', 'elu')),
  imagem_url text,
  playlist_url text,
  pixel_id text check (pixel_id is null or pixel_id ~ '^\d{6,20}$'),
  cor_painel text not null default '#111111' check (cor_painel ~ '^#[0-9a-fA-F]{6}$'),
  cor_destaque text not null default '#ffffff' check (cor_destaque ~ '^#[0-9a-fA-F]{6}$'),
  filtro_ligado boolean not null default true,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Token da API de Conversões: só o servidor lê (sem grant para ninguém do painel).
create table artistas_segredos (
  artista_id uuid primary key references artistas(id) on delete cascade,
  capi_token text,
  capi_codigo_teste text,
  atualizado_em timestamptz not null default now()
);

create table membros (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references contas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel papel not null,
  artista_id uuid references artistas(id) on delete cascade,
  criado_em timestamptz not null default now(),
  constraint artista_tem_artista check ((papel = 'artista') = (artista_id is not null))
);
create unique index membros_unico on membros (conta_id, user_id, coalesce(artista_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index membros_user on membros (user_id);

-- ============ Smart links ============
create table smart_links (
  id uuid primary key default gen_random_uuid(),
  artista_id uuid not null references artistas(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  titulo text not null,
  subtitulo text not null default '',
  capa_url text,
  entrada text,             -- o que foi colado ao criar (URL, ISRC ou UPC)
  isrc text,
  upc text,
  -- [{ "chave": "spotify", "url": "...", "auto": true, "ativo": true }], na ordem da página
  plataformas jsonb not null default '[]'::jsonb,
  pede_contato boolean not null default true,
  no_ar boolean not null default true,
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (artista_id, slug)
);

-- ============ Acessos (página do fã) ============
create table acessos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  link_id uuid references smart_links(id) on delete set null,
  artista_id uuid not null references artistas(id) on delete cascade,
  tipo tipo_acesso not null,
  plataforma text not null default '',
  origem text not null default 'direto',      -- instagram, tiktok, meta, direto, sem-origem...
  pago boolean not null default false,          -- chegou de anúncio (fbclid, gclid, ttclid ou utm pago)
  campanha text not null default '',
  anuncio text not null default '',
  app text not null default '',                 -- instagram, facebook, tiktok, whatsapp, navegador
  aparelho text not null default '',            -- mobile, tablet, desktop
  sistema text not null default '',             -- iOS, Android, macOS, Windows...
  referer text not null default '',
  visitante text not null default '',
  ip inet,                                      -- apagado depois de 30 dias (limpar_dados_antigos)
  ip_mascarado text not null default '',
  pais text not null default '',
  estado text not null default '',
  cidade text not null default '',
  status status_acesso not null,
  motivo text not null default '',
  eid text
);
create index acessos_artista_data on acessos (artista_id, criado_em desc);
create index acessos_link_data on acessos (link_id, criado_em desc);
create unique index acessos_eid on acessos (eid, tipo) where eid is not null;
create index acessos_visitante on acessos (visitante, link_id, criado_em desc);

-- ============ Fãs (contatos) ============
create table fas (
  id uuid primary key default gen_random_uuid(),
  artista_id uuid not null references artistas(id) on delete cascade,
  link_id uuid references smart_links(id) on delete set null,
  email text,
  whatsapp text,
  nome text not null default '',
  consentimento text not null,                  -- o texto que a pessoa aceitou
  consentiu_em timestamptz not null default now(),
  visitante text not null default '',
  origem text not null default '',
  cidade text not null default '',
  criado_em timestamptz not null default now(),
  constraint fa_tem_contato check (email is not null or whatsapp is not null)
);
create unique index fas_email on fas (artista_id, lower(email)) where email is not null;
create unique index fas_whatsapp on fas (artista_id, whatsapp) where whatsapp is not null;

-- ============ Filtro de robôs: histórico ============
create table filtro_historico (
  id bigint generated always as identity primary key,
  artista_id uuid not null references artistas(id) on delete cascade,
  ligado boolean not null,
  por uuid references auth.users(id),
  em timestamptz not null default now()
);

-- ============ Fila de envio ao Meta (API de Conversões) ============
create table meta_envios (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  artista_id uuid not null references artistas(id) on delete cascade,
  evento text not null,
  event_id text not null,
  payload jsonb not null,
  estado estado_envio not null default 'pendente',
  tentativas int not null default 0,
  resposta text not null default '',
  enviado_em timestamptz
);
create index meta_envios_fila on meta_envios (estado, criado_em) where estado in ('pendente', 'erro');

-- ============ Conexões com as redes ============
-- Tokens só o servidor lê.
create table tokens_externos (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references contas(id) on delete cascade,
  rede rede not null,
  usuario_externo text not null default '',
  token text not null,
  expira_em timestamptz,
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now()
);

create table conexoes (
  id uuid primary key default gen_random_uuid(),
  artista_id uuid not null references artistas(id) on delete cascade,
  rede rede not null,
  externo_id text not null default '',          -- act_123 (conta de anúncios), id da conta do Instagram...
  nome text not null default '',
  estado estado_conexao not null default 'aguardando',
  token_id uuid references tokens_externos(id) on delete set null,
  conectada_por uuid references auth.users(id),
  conectada_em timestamptz,
  ultima_leitura timestamptz,
  erro text not null default '',
  unique (artista_id, rede)
);

-- ============ Dados lidos das redes ============
create table meta_anuncios_dia (
  artista_id uuid not null references artistas(id) on delete cascade,
  data date not null,
  conta_anuncios text not null,
  campanha_id text not null default '',
  campanha_nome text not null default '',
  anuncio_id text not null,
  anuncio_nome text not null default '',
  gasto numeric(12, 2) not null default 0,
  impressoes bigint not null default 0,
  alcance bigint not null default 0,
  cliques bigint not null default 0,
  conversoes numeric(12, 2) not null default 0,   -- como o Meta atribui
  acoes jsonb not null default '[]'::jsonb,
  lido_em timestamptz not null default now(),
  primary key (artista_id, data, anuncio_id)
);

create table ig_conta_dia (
  artista_id uuid not null references artistas(id) on delete cascade,
  data date not null,
  seguidores bigint,
  alcance bigint,
  visitas_perfil bigint,
  lido_em timestamptz not null default now(),
  primary key (artista_id, data)
);

create table ig_posts (
  midia_id text primary key,
  artista_id uuid not null references artistas(id) on delete cascade,
  publicado_em timestamptz,
  formato text not null default '',
  legenda text not null default '',
  link text not null default '',
  miniatura_url text,
  alcance bigint,
  visualizacoes bigint,
  curtidas bigint,
  comentarios bigint,
  salvos bigint,
  compartilhamentos bigint,
  atualizado_em timestamptz not null default now()
);
create index ig_posts_artista on ig_posts (artista_id, publicado_em desc);

-- ============ Detector de quedas ============
create table checagens (
  id bigint generated always as identity primary key,
  link_id uuid not null references smart_links(id) on delete cascade,
  criado_em timestamptz not null default now(),
  ok boolean not null,
  http int,
  ms int,
  erro text not null default ''
);
create index checagens_link on checagens (link_id, criado_em desc);

-- ============ Funções de permissão ============
create function eh_membro(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where conta_id = c and user_id = auth.uid());
$$;

create function eh_dono(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where conta_id = c and user_id = auth.uid() and papel = 'dono');
$$;

-- Dono e gestor operam todos os artistas da conta.
create function pode_operar_artista(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros m join artistas ar on ar.conta_id = m.conta_id
    where ar.id = a and m.user_id = auth.uid() and m.papel in ('dono', 'gestor')
  );
$$;

create function pode_ver_artista(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros m join artistas ar on ar.conta_id = m.conta_id
    where ar.id = a and m.user_id = auth.uid()
      and (m.papel in ('dono', 'gestor') or m.artista_id = a)
  );
$$;

-- Lista de fãs: dono e o próprio artista (decisão de 15/12).
create function pode_ver_fas(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros m join artistas ar on ar.conta_id = m.conta_id
    where ar.id = a and m.user_id = auth.uid()
      and (m.papel = 'dono' or (m.papel = 'artista' and m.artista_id = a))
  );
$$;

create function eh_dono_do_artista(a uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from membros m join artistas ar on ar.conta_id = m.conta_id
    where ar.id = a and m.user_id = auth.uid() and m.papel = 'dono'
  );
$$;

-- Quem está logado é da equipe (dono ou gestor) de alguma conta?
create function sou_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and papel in ('dono', 'gestor'));
$$;

-- ============ Ações com regra própria ============
create function mudar_filtro(a uuid, ligar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not pode_operar_artista(a) then raise exception 'sem permissão para mudar o filtro'; end if;
  update artistas set filtro_ligado = ligar where id = a;
  insert into filtro_historico (artista_id, ligado, por) values (a, ligar, auth.uid());
end;
$$;

create function apagar_fa(f uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select artista_id into a from fas where id = f;
  if a is null then return; end if;
  if not eh_dono_do_artista(a) then raise exception 'só o dono apaga dados de um fã'; end if;
  delete from fas where id = f;
end;
$$;

-- Número de fãs para quem não vê a lista (gestor).
create function contagem_fas(a uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select case when pode_ver_artista(a) then (select count(*) from fas where artista_id = a) else 0 end;
$$;

-- Limpeza diária (chamada pelo cron com a chave do servidor).
create function limpar_dados_antigos() returns void
language sql security definer set search_path = public as $$
  update acessos set ip = null where ip is not null and criado_em < now() - interval '30 days';
  update meta_envios set payload = '{}'::jsonb where payload <> '{}'::jsonb and criado_em < now() - interval '30 days';
  delete from checagens where criado_em < now() - interval '90 days';
$$;

-- ============ Perfil criado com o usuário ============
create function novo_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (id, email, nome) values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'nome', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger perfil_ao_criar_usuario after insert on auth.users for each row execute function novo_perfil();

create function tocar_atualizado() returns trigger language plpgsql as $$
begin new.atualizado_em = now(); return new; end; $$;
create trigger smart_links_atualizado before update on smart_links for each row execute function tocar_atualizado();

-- ============ RLS ============
alter table contas enable row level security;
alter table perfis enable row level security;
alter table artistas enable row level security;
alter table artistas_segredos enable row level security;
alter table membros enable row level security;
alter table smart_links enable row level security;
alter table acessos enable row level security;
alter table fas enable row level security;
alter table filtro_historico enable row level security;
alter table meta_envios enable row level security;
alter table tokens_externos enable row level security;
alter table conexoes enable row level security;
alter table meta_anuncios_dia enable row level security;
alter table ig_conta_dia enable row level security;
alter table ig_posts enable row level security;
alter table checagens enable row level security;

create policy contas_ver on contas for select to authenticated using (eh_membro(id));
create policy contas_editar on contas for update to authenticated using (eh_dono(id)) with check (eh_dono(id));

create policy perfis_ver on perfis for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from membros a join membros b on a.conta_id = b.conta_id
    where a.user_id = auth.uid() and b.user_id = perfis.id
  )
);
create policy perfis_editar on perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy membros_ver on membros for select to authenticated using (eh_membro(conta_id));
create policy membros_criar on membros for insert to authenticated with check (eh_dono(conta_id));
create policy membros_editar on membros for update to authenticated using (eh_dono(conta_id)) with check (eh_dono(conta_id));
create policy membros_apagar on membros for delete to authenticated using (eh_dono(conta_id));

create policy artistas_ver on artistas for select to authenticated using (pode_ver_artista(id));
create policy artistas_criar on artistas for insert to authenticated with check (eh_dono(conta_id));
create policy artistas_editar on artistas for update to authenticated using (pode_operar_artista(id)) with check (pode_operar_artista(id));
create policy artistas_apagar on artistas for delete to authenticated using (eh_dono(conta_id));

create policy links_ver on smart_links for select to authenticated using (pode_ver_artista(artista_id));
create policy links_criar on smart_links for insert to authenticated with check (pode_operar_artista(artista_id));
create policy links_editar on smart_links for update to authenticated using (pode_operar_artista(artista_id)) with check (pode_operar_artista(artista_id));
create policy links_apagar on smart_links for delete to authenticated using (pode_operar_artista(artista_id));

create policy acessos_ver on acessos for select to authenticated using (pode_ver_artista(artista_id));
create policy fas_ver on fas for select to authenticated using (pode_ver_fas(artista_id));
create policy filtro_ver on filtro_historico for select to authenticated using (pode_ver_artista(artista_id));
create policy conexoes_ver on conexoes for select to authenticated using (pode_ver_artista(artista_id));
create policy anuncios_ver on meta_anuncios_dia for select to authenticated using (pode_ver_artista(artista_id));
create policy ig_dia_ver on ig_conta_dia for select to authenticated using (pode_ver_artista(artista_id));
create policy ig_posts_ver on ig_posts for select to authenticated using (pode_ver_artista(artista_id));
create policy checagens_ver on checagens for select to authenticated using (
  exists (select 1 from smart_links l where l.id = checagens.link_id and pode_ver_artista(l.artista_id))
);
-- artistas_segredos, meta_envios e tokens_externos: sem política = ninguém do painel lê ou escreve.

-- ============ Permissões (o projeto não expõe tabelas novas sozinho) ============
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;

grant usage on schema public to authenticated;
grant select, update on contas to authenticated;
grant select, update (nome, testar_como_fa_ate) on perfis to authenticated;
grant select, insert, update, delete on membros, smart_links to authenticated;
grant select, insert, delete on artistas to authenticated;
grant update (nome, chamar_como, pronome, imagem_url, playlist_url, pixel_id, cor_painel, cor_destaque, ativo) on artistas to authenticated;
grant select (id, criado_em, link_id, artista_id, tipo, plataforma, origem, pago, campanha, anuncio, app, aparelho, sistema,
              referer, visitante, ip_mascarado, pais, estado, cidade, status, motivo) on acessos to authenticated;
grant select on fas, filtro_historico, conexoes, meta_anuncios_dia, ig_conta_dia, ig_posts, checagens to authenticated;

grant execute on function eh_membro(uuid), eh_dono(uuid), pode_operar_artista(uuid), pode_ver_artista(uuid), pode_ver_fas(uuid),
  eh_dono_do_artista(uuid), sou_equipe(), mudar_filtro(uuid, boolean), apagar_fa(uuid), contagem_fas(uuid) to authenticated;
-- O servidor (chave secreta) escreve acessos, fãs, fila do Meta, tokens e dados das redes.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- limpar_dados_antigos: só a chave do servidor (service_role) chama.
