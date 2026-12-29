import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Salva o treino de quem treina sem personal e o torna o atual. Os anteriores
 * são desativados, não apagados: o histórico aponta para eles.
 */
export async function activateSoloWorkout(
  supabase: SupabaseClient<Database>,
  { userId, studentId, name, days }: { userId: string; studentId: string; name: string; days: unknown },
) {
  const { data, error } = await supabase
    .from('workouts')
    .insert({ personal_id: userId, student_id: studentId, name, days: days as any, is_active: true })
    .select('id')
    .single();
  if (error) return { error };

  return supabase.from('workouts').update({ is_active: false }).eq('student_id', studentId).neq('id', data.id);
}
