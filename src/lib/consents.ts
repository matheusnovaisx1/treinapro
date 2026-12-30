import type { SupabaseClient } from '@supabase/supabase-js';
import { legalReady } from '@/lib/legal';

export type ConsentKind = 'termos' | 'dados_saude';

// Versão do texto que a pessoa aceitou, registrada em user_consents.
// Mudou o texto? Mude a versão: o app pede um novo aceite.
export const CONSENT_VERSIONS: Record<ConsentKind, string> = {
  termos: '2026-12-30',
  dados_saude: '2026-12-29',
};

function findConsent(supabase: SupabaseClient<any>, userId: string, kind: ConsentKind) {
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
 * A pessoa precisa aceitar os termos antes de continuar? Só depois que os dados da empresa
 * forem preenchidos. Em caso de erro, libera: uma falha de consulta não pode trancar todo mundo.
 */
export async function needsTermsAcceptance(
  supabase: SupabaseClient<any>,
  userId: string,
  ready: boolean = legalReady()
): Promise<boolean> {
  if (!ready) return false;
  const { data, error } = await findConsent(supabase, userId, 'termos');
  if (error) {
    console.error('Falha ao consultar aceite dos termos:', error.message);
    return false;
  }
  return !data?.length;
}
