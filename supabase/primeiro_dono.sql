-- Rodar UMA vez, depois das migrações 0001 e 0002, no SQL Editor do Supabase.
-- Antes: Authentication › Users › Add user › Create new user, com o e-mail do Bob e "Auto Confirm User" marcado.
-- Troque SEU_EMAIL_AQUI pelo e-mail do Bob (o mesmo do Add user).
with conta as (
  insert into contas (nome) values ('Lúdica') returning id
)
insert into membros (conta_id, user_id, papel)
select conta.id, u.id, 'dono' from conta, auth.users u where lower(u.email) = lower('SEU_EMAIL_AQUI');

-- Confere: deve mostrar 1 linha com papel "dono".
select m.papel, u.email, c.nome from membros m join auth.users u on u.id = m.user_id join contas c on c.id = m.conta_id;
