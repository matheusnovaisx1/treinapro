import type { SupabaseClient } from '@supabase/supabase-js';

export type ConsentKind = 'dados_saude';

// Versão do texto que a pessoa aceitou, registrada em user_consents.
// Mudou o texto do consentimento? Mude a versão: o app pede um novo aceite.
export const CONSENT_VERSIONS: Record<ConsentKind, string> = {
  dados_saude: '2026-12-29',
};

/** Consentimento vigente na versão atual. Em caso de erro, responde false (não coleta sem consentimento). */
export async function hasConsent(supabase: SupabaseClient<any>, userId: string, kind: ConsentKind): Promise<boolean> {
  const { data, error } = await supabase
    .from('user_consents')
    .select('id')
    .eq('user_id', userId)
    .eq('kind', kind)
    .eq('version', CONSENT_VERSIONS[kind])
    .is('revoked_at', null)
    .limit(1);
  if (error) console.error('Falha ao consultar consentimento:', error.message);
  return !error && !!data?.length;
}
