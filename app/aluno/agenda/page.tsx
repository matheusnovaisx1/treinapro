import { PageHeader } from '@/components/nav/page-header';
import { redirect } from 'next/navigation';
import { CalendarDays } from 'lucide-react';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { AlunoAgenda } from '@/components/lessons/aluno-agenda';
import { EmptyState } from '@/components/ui/empty-state';
import { createClient } from '@/lib/supabase/server';

const WEEK = 7 * 86_400_000;

export default async function AlunoAgendaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('personal_id').eq('id', user!.id).single();
  if (!profile?.personal_id) redirect('/aluno/dashboard');

  const now = Date.now();
  const [{ data: personal }, { data }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', profile.personal_id).single(),
    supabase
      .from('lessons')
      .select('*, student:students!inner(profile_id)')
      .eq('student.profile_id', user!.id)
      .eq('personal_id', profile.personal_id)
      .gt('starts_at', new Date(now).toISOString())
      .order('starts_at')
      .limit(500),
  ]);
  // Aula cancelada só interessa quando era para já.
  const lessons = (data ?? []).filter((l) => l.status !== 'cancelada' || Date.parse(l.starts_at) < now + WEEK);

  return (
    <div className="space-y-4">
      <PageHeader title="Aulas" back={{ href: '/aluno/personal', label: 'Meu personal' }} />
      {lessons.length ? (
        <AlunoAgenda lessons={lessons} personalName={personal?.full_name?.split(' ')[0] ?? 'Seu personal'} />
      ) : (
        <EmptyState
          illustration={<CalendarDays className="h-12 w-12 text-accent" />}
          title="Nenhuma aula marcada"
          description="Quando seu personal marcar um horário, ele aparece aqui para você confirmar."
        />
      )}
      <EnableNotifications />
    </div>
  );
}
