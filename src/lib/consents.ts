import type { SupabaseClient } from '@supabase/supabase-js';
import { CONSENT_VERSIONS, LEGAL_REVIEWED, type ConsentKind } from '@/lib/legal';

async function findConsent(supabase: SupabaseClient<any>, userId: string, kind: ConsentKind) {
  return supabase
    .from('user_consents')
    .select('id')
    .eq('user_id', userId)
    .eq('kind', kind)
    .eq('version', CONSENT_VERSIONS[kind])
    .is('revoked_at', null)
    .limit(1);
}

/** Consentimento vigente na versão atual. Em caso de erro, responde false (não coleta sem consentimento). */
export async function hasConsent(supabase: SupabaseClient<any>, userId: string, kind: ConsentKind): Promise<boolean> {
  const { data, error } = await findConsent(supabase, userId, kind);
  if (error) console.error('Falha ao consultar consentimento:', error.message);
  return !error && !!data?.length;
}

/**
 * O usuário precisa aceitar os termos antes de continuar?
 * Só vale com os textos revisados. Em caso de erro, libera o acesso para uma falha
 * de consulta não trancar todo mundo fora do app.
 */
export async function needsTermsAcceptance(
  supabase: SupabaseClient<any>,
  userId: string,
  reviewed: boolean = LEGAL_REVIEWED
): Promise<boolean> {
  if (!reviewed) return false;
  const { data, error } = await findConsent(supabase, userId, 'termos');
  if (error) {
    console.error('Falha ao consultar aceite dos termos:', error.message);
    return false;
  }
  return !data?.length;
}
