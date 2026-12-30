import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/** Plano pago de quem treina sem personal. O preço ainda não foi à venda: ver paidPlansOpen(). */
export const AI_PRICE = 14.9;

/**
 * Só no servidor: quem vê o treino com IA. Sem a chave, ninguém. Com ela, só as contas com
 * acesso em ai_access, que servem de teste, até AI_OPEN=1 abrir para todos.
 */
export async function aiVisible(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  if (!process.env.ANTHROPIC_API_KEY) return false;
  if (process.env.AI_OPEN === '1') return true;
  const { data } = await supabase.from('ai_access').select('until').eq('profile_id', userId).maybeSingle();
  return !!data && new Date(data.until) > new Date();
}

/** Pedidos por dia no app inteiro: trava de gasto. */
export const AI_DAILY_CAP = 200;
