-- =========================================================
-- 018 — CONSENTIMENTOS E EXCLUSÃO DE CONTA
-- Registra o aceite dos termos e o consentimento para dados de saúde, com versão e data.
-- Rode no SQL Editor do Supabase ANTES de publicar o código que usa esta tabela.
-- O histórico é preservado: revogar preenche revoked_at, e aceitar de novo cria outra linha.
-- Também corrige a exclusão de conta: o banco recusava apagar um personal que já tinha
-- pedido avaliação a algum aluno, por causa de assessments.created_by.
-- =========================================================

begin;

create table user_consents (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('termos', 'dados_saude')),
  version text not null,
  accepted_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- No máximo um consentimento vigente por usuário, tipo e versão.
create unique index uniq_user_consents_active
  on user_consents(user_id, kind, version) where revoked_at is null;

alter table user_consents enable row level security;

create policy "user_consents_select_own"
  on user_consents for select
  using (user_id = auth.uid());

-- Só o servidor grava (service role, em /api/consents): assim o usuário não altera datas nem versões.
revoke all on user_consents from anon, authenticated;
grant select on user_consents to authenticated;

alter table assessments drop constraint assessments_created_by_fkey;
alter table assessments add constraint assessments_created_by_fkey
  foreign key (created_by) references profiles(id) on delete set null;

commit;
