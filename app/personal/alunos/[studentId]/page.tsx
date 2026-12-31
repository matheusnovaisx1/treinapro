import Link from 'next/link';
import { CalendarDays, MessageSquare, Phone, CalendarRange } from 'lucide-react';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PageHeader } from '@/components/nav/page-header';
import { StudentTabs } from '@/components/personal/student-tabs';
import { isPendingAssessment, measureNumber } from '@/lib/assessments';
import { initials } from '@/lib/utils';
import { hasPremiumFeatures } from '@/lib/plans';
import { whatsappLink } from '@/lib/whatsapp';
import type { EvolutionPoint } from '@/components/personal/evolution-chart';

export default async function StudentProfilePage(props: { params: Promise<{ studentId: string }> }) {
  const params = await props.params;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase
    .from('students')
    .select('id, status, notes, created_at, profile:profiles!students_profile_id_fkey(full_name, email, avatar_url, phone)')
    .eq('id', params.studentId)
    .eq('personal_id', user!.id)
    .single();

  if (!student) notFound();

  const [{ data: anamneses }, { data: assessments }, { data: workouts }, { data: templates }, { data: owner }] = await Promise.all([
    supabase.from('anamneses').select('*').eq('student_id', student.id).order('sent_at', { ascending: false }),
    supabase.from('assessments').select('*').eq('student_id', student.id).order('created_at', { ascending: false }),
    supabase.from('workouts').select('*').eq('student_id', student.id).order('created_at', { ascending: false }),
    supabase.from('anamnese_templates').select('*').or(`personal_id.eq.${user!.id},personal_id.is.null`),
    supabase.from('profiles').select('plan').eq('id', user!.id).single(),
  ]);

  const workoutIds = (workouts ?? []).map((w) => w.id);
  const { data: workoutLogs } = workoutIds.length
    ? await supabase.from('workout_logs').select('*').in('workout_id', workoutIds).order('completed_at', { ascending: false })
    : { data: [] as any[] };

  const evolutionData: EvolutionPoint[] = (assessments ?? [])
    .filter((a) => a.type === 'morfologica' && !isPendingAssessment(a))
    .map((a) => ({ date: a.created_at, weight: measureNumber((a.data as any).peso ?? (a.data as any).weight), bodyFat: measureNumber((a.data as any).gordura ?? (a.data as any).bodyFat) }))
    .reverse();

  const profile = student.profile as any;

  const actions = [
    { href: `/personal/alunos/${student.id}/chat`, label: 'Chat', icon: MessageSquare },
    ...(profile?.phone
      ? [{ href: whatsappLink(profile.phone, `Oi ${profile.full_name?.split(' ')[0] ?? ''}! `), label: 'WhatsApp', icon: Phone, external: true }]
      : []),
    { href: `/personal/agenda?aluno=${student.id}`, label: 'Marcar aula', icon: CalendarDays },
    { href: `/personal/alunos/${student.id}/plano`, label: 'Plano', icon: CalendarRange },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={profile?.full_name ?? 'Aluno'} back={{ href: '/personal/alunos', label: 'Alunos' }}>
        <Avatar className="h-12 w-12">
          <AvatarImage src={profile?.avatar_url ?? undefined} alt="" className="object-cover" />
          <AvatarFallback className="text-sm">{initials(profile?.full_name)}</AvatarFallback>
        </Avatar>
      </PageHeader>

      <nav aria-label="Ações com o aluno" className="flex gap-2">
        {actions.map(({ href, label, icon: Icon, external = false }) => (
          <Link
            key={label}
            href={href}
            {...(external && { target: '_blank', rel: 'noreferrer' })}
            className="tp-tap flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl bg-card px-1 py-3 text-xs font-bold hover:bg-secondary"
          >
            <Icon className="h-5 w-5 text-accent" /> {label}
          </Link>
        ))}
      </nav>

      <StudentTabs
        studentId={student.id}
        studentName={profile?.full_name ?? 'Aluno'}
        studentEmail={profile?.email}
        notes={student.notes}
        anamneses={anamneses ?? []}
        assessments={assessments ?? []}
        workouts={workouts ?? []}
        workoutLogs={workoutLogs ?? []}
        templates={templates ?? []}
        evolutionData={evolutionData}
        canExportReport={hasPremiumFeatures(owner?.plan)}
      />
    </div>
  );
}
