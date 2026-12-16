-- INEZ 0003 — mensagem do artista para o ouvinte, abaixo do título na página do fã (pedido do Bob, 16/12).
alter table smart_links add column mensagem text not null default '' check (char_length(mensagem) <= 280);
