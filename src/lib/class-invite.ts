import { nanoid } from 'nanoid';
import { getPlanTier, type PlanId } from '@/lib/plans';
import type { createClient } from '@/lib/supabase/server';

type Result = { token: string; error?: undefined } | { token?: undefined; error: string };

/**
 * O link da turma do personal, que serve para todos os alunos dele. Na primeira vez,
 * cria; com `renew`, invalida o atual e cria outro. Sem vaga no plano, devolve
 * PLAN_LIMIT_REACHED.
 */
export async function classInviteToken(
  supabase: ReturnType<typeof createClient>,
  personalId: string,
  plan: PlanId,
  renew = false
): Promise<Result> {
  const { studentLimit } = getPlanTier(plan);
  if (studentLimit !== null) {
    const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).eq('personal_id', personalId);
    if ((count ?? 0) >= studentLimit) return { error: 'PLAN_LIMIT_REACHED' };
  }

  const current = () =>
    supabase.from('invites').select('token').eq('personal_id', personalId).eq('reusable', true).eq('status', 'pending').maybeSingle();

  if (renew) {
    const { error } = await supabase
      .from('invites')
      .update({ status: 'expired' })
      .eq('personal_id', personalId)
      .eq('reusable', true)
      .eq('status', 'pending');
    if (error) return { error: error.message };
  } else {
    const { data } = await current();
    if (data) return { token: data.token };
  }

  const token = nanoid(24);
  const { error } = await supabase
    .from('invites')
    .insert({ personal_id: personalId, token, reusable: true, expires_at: '2100-01-01T00:00:00Z' });
  if (!error) return { token };

  // Duas chamadas ao mesmo tempo: a outra já criou o link.
  const { data: raced } = await current();
  return raced ? { token: raced.token } : { error: error.message };
}
