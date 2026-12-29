-- CORREÇÃO DE SEGURANÇA IMPORTANTE: aplique assim que possível.
--
-- Limita quais colunas de `profiles` o próprio usuário pode gravar. Plano, papel,
-- vínculo com o personal e ids do Stripe passam a mudar só pelo servidor, com a
-- service role (convite e webhook do Stripe), que não é afetada.
-- A view `public_personal_profiles` passa a ser somente leitura.
--
-- ATENÇÃO: coluna nova em `profiles` nasce bloqueada para escrita do usuário. Se ele
-- puder editá-la, inclua a coluna em um novo `grant update (...)`.
--
-- Pode ser aplicada antes ou depois do deploy, e mais de uma vez. Antes do deploy, o
-- checkout continua funcionando: o webhook grava o `stripe_customer_id` ao concluir.

begin;

revoke insert, update, delete, truncate on profiles from anon, authenticated;

grant insert (id, role, full_name, email, avatar_url, plan) on profiles to authenticated;

grant update (
  full_name, avatar_url, phone, bio,
  brand_color, brand_logo_url, public_slug, is_public_page_enabled
) on profiles to authenticated;

drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own"
  on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_insert_own" on profiles;
create policy "profiles_insert_own"
  on profiles for insert
  with check (
    id = auth.uid()
    and plan = 'free'
    and personal_id is null
    and stripe_customer_id is null
    and stripe_subscription_id is null
  );

revoke all on public_personal_profiles from anon, authenticated;
grant select on public_personal_profiles to anon, authenticated;

commit;
