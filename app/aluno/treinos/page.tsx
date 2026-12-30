import Link from 'next/link';
import { ArrowRight, ChevronRight, FileUp, Repeat, Sparkles } from 'lucide-react';
import { heroButton, WorkoutHero } from '@/components/aluno/workout-hero';
import { LinkCard } from '@/components/link-card';
import { AreaTabs } from '@/components/nav/area-tabs';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { aiVisible } from '@/lib/ai/config';
import { createClient } from '@/lib/supabase/server';
import { cn, plural } from '@/lib/utils';
import { splitWorkouts, upcomingDay } from '@/lib/workouts';

export default async function TreinosPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id, personal_id').eq('profile_id', user!.id).maybeSingle();
  // Sem linha em students, a pessoa acabou de criar a conta sem personal.
  const solo = !student || student.personal_id === user!.id;

  const { data: workouts } = student
    ? await supabase
        .from('workouts')
        .select('id, name, days, is_active, is_extra, created_at')
        .eq('student_id', student.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
    : { data: null };
  const { routine, extras } = splitWorkouts(workouts ?? []);
  const available = [...(routine ? [routine] : []), ...extras].filter((w) => (w.days as any[])?.length);

  const { data: lastLog } = routine
    ? await supabase
        .from('workout_logs')
        .select('day_key')
        .eq('workout_id', routine.id)
        .order('completed_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null };
  const next = routine && upcomingDay((routine.days as any[]) ?? [], lastLog?.day_key);

  const showReview = solo && !!routine && (await aiVisible(supabase, user!.id));

  return (
    <div className="space-y-6">
      <AreaTabs />

      {routine && next && (
        <WorkoutHero eyebrow="Próximo treino" dayKey={next.key} title={next.label} detail={plural((next.exercises ?? []).length, 'exercício')}>
          <Button className={heroButton} asChild>
            <Link href={`/aluno/treinos/${routine.id}?day=${encodeURIComponent(next.key)}`}>
              Ver treino <ArrowRight />
            </Link>
          </Button>
        </WorkoutHero>
      )}

      {showReview && (
        <LinkCard
          href="/aluno/rotina/ia/revisao"
          icon={<Sparkles className="h-5 w-5" />}
          title="Revisão da semana"
          text="A IA olha o que você fez e sugere ajustes."
        />
      )}

      {solo && (
        <LinkCard
          href="/aluno/rotina/importar?origem=treinos"
          icon={<FileUp className="h-5 w-5" />}
          title="Importar treino"
          text="Envie um PDF ou cole o texto e confira antes de salvar."
        />
      )}

      {available.map((workout) => (
        <section key={workout.id} aria-label={workout.name}>
          <div className="mb-2 flex min-h-11 items-center justify-between gap-3 px-1">
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold leading-tight">{workout.name}</h2>
              {workout !== routine && <p className="text-sm text-muted-foreground">Extra, para fazer quando quiser</p>}
            </div>
            {solo && workout === routine && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/aluno/rotina">
                  <Repeat /> Trocar
                </Link>
              </Button>
            )}
          </div>
          <ul className="overflow-hidden rounded-3xl bg-card">
            {(workout.days as any[]).map((d) => {
              const isNext = workout === routine && d === next;
              return (
                <li key={d.key} className="group">
                  <Link
                    href={`/aluno/treinos/${workout.id}?day=${encodeURIComponent(d.key)}`}
                    className="flex min-h-[4.5rem] items-center gap-4 pl-4 transition-colors hover:bg-foreground/5 active:bg-foreground/5"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.875rem] font-display text-xl font-extrabold',
                        isNext ? 'bg-accent text-accent-foreground' : 'bg-foreground/[0.07]'
                      )}
                    >
                      {String(d.key).slice(0, 2)}
                    </span>
                    <span className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b py-3 pr-4 group-last:border-0">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{d.label}</span>
                        <span className="block text-sm text-muted-foreground">{plural((d.exercises ?? []).length, 'exercício')}</span>
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/60" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {!available.length && (
        <EmptyState
          illustration={<DumbbellMascot />}
          title={solo ? 'Escolha seu primeiro treino' : 'Seu treino está a caminho'}
          description={solo ? 'Comece com um treino pronto ou monte o seu.' : 'Assim que seu personal montar o treino, ele aparece aqui.'}
        >
          <Button variant="accent" size="lg" asChild>
            <Link href={solo ? '/aluno/rotina' : '/aluno/chat'}>{solo ? 'Escolher meu treino' : 'Falar com meu personal'}</Link>
          </Button>
        </EmptyState>
      )}
    </div>
  );
}
