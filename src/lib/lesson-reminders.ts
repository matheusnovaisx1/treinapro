import { lessonReminder } from '@/lib/lessons';
import { notifyOnce } from '@/lib/notify';
import type { createAdminClient } from '@/lib/supabase/server';

const DAY = 86_400_000;

/**
 * Roda no cron das 9h e lembra os alunos inscritos da primeira aula das próximas 24
 * horas, então a aula das 7h é lembrada na véspera. É à parte do limite de um lembrete
 * por dia, mas respeita quem desligou os lembretes. Nunca lança erro.
 */
export async function sendLessonReminders(admin: ReturnType<typeof createAdminClient>, subscribers: string[], now: Date = new Date()) {
  const { data, error } = await admin
    .from('lessons')
    .select('id, starts_at, status, place, student:students!inner(profile_id)')
    .in('status', ['marcada', 'confirmada'])
    .gt('starts_at', now.toISOString())
    .lte('starts_at', new Date(now.getTime() + DAY).toISOString())
    .order('starts_at')
    .limit(1000);
  if (error) {
    console.error('Falha ao buscar as aulas do dia:', error);
    return 0;
  }

  const first = new Map<string, (typeof lessons)[number]>();
  const lessons = data as unknown as { id: string; starts_at: string; status: 'marcada' | 'confirmada'; place: string | null; student: { profile_id: string } }[];
  const subscribed = new Set(subscribers);
  for (const l of lessons) {
    if (subscribed.has(l.student.profile_id) && !first.has(l.student.profile_id)) first.set(l.student.profile_id, l);
  }
  if (!first.size) return 0;

  const { data: off } = await admin.from('push_prefs').select('profile_id').in('profile_id', [...first.keys()]).eq('reminders', false);
  off?.forEach((p) => first.delete(p.profile_id));

  const sent = await Promise.all(
    [...first].map(([profileId, l]) => notifyOnce(admin, profileId, `aula-lembrete:${l.id}:${l.starts_at}`, lessonReminder(l, now)))
  );
  return sent.reduce((a, b) => a + b, 0);
}
