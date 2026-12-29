-- CORREÇÃO DE SEGURANÇA: aplique assim que possível.
--
-- O vínculo personal <-> aluno passa a ser criado só pelo servidor, no aceite do
-- convite (POST /api/invites/accept, com a service role). Pelo app, o personal
-- continua lendo e excluindo os próprios vínculos e editando as anotações (`notes`).
--
-- Coluna nova em `students` nasce bloqueada para escrita do usuário. Se o personal
-- puder editá-la, inclua a coluna em um novo `grant update (...)`.
--
-- Não depende das migrations 015 e 016, nem de deploy. Pode ser aplicada mais de uma vez.

begin;

revoke insert, update, truncate on students from anon, authenticated;
grant update (notes) on students to authenticated;

commit;
