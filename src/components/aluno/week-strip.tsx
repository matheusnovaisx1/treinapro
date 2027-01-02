import { Check, Moon } from 'lucide-react';
import type { Streak } from '@/lib/streak';
import { StreakCalendar } from '@/components/aluno/streak-calendar';
import type { currentWeek } from '@/lib/utils';
import { cn, plural } from '@/lib/utils';

const DAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

// A sequência e a semana da pessoa: um círculo por dia, cheio nos dias em que ela
// treinou e com uma lua nos de descanso que não quebraram a sequência.
export function WeekStrip({
  week,
  target,
  streak,
  activeDays = [],
  showStreak = false,
}: {
  week: ReturnType<typeof currentWeek>;
  target: number;
  streak?: Streak;
  /** Dias treinados fora da rotina do app (rank), para marcar na semana. */
  activeDays?: string[];
  /** Conta a sequência e o recorde por extenso, em cima da semana. */
  showStreak?: boolean;
}) {
  const goalMet = target > 0 && week.workouts >= target;
  const days = week.days.map((d) => ({ ...d, done: d.done || activeDays.includes(d.date) }));
  const rested = (d: (typeof days)[number]) => !d.done && !d.isToday && !d.isFuture && !!streak?.start && d.date > streak.start;
  return (
    <section aria-label={showStreak ? 'Sua sequência e sua semana' : 'Sua semana'} className={cn(showStreak && 'rounded-3xl bg-card p-5')}>
      {showStreak && streak && <StreakCalendar streak={streak} activeDays={activeDays} />}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Sua semana</h2>
        <p className={cn('text-sm font-bold', goalMet ? 'text-gold' : 'text-muted-foreground')}>
          {goalMet ? 'Meta batida!' : target > 0 ? `${week.workouts} de ${target} treinos` : plural(days.filter((d) => d.done).length, 'dia treinado', 'dias treinados')}
        </p>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1.5">
        {days.map((d, i) => (
          <li key={d.date} className="flex flex-col items-center gap-1.5">
            <span aria-hidden className={cn('text-xs font-bold', d.isToday ? 'text-accent' : 'text-muted-foreground')}>
              {d.letter}
            </span>
            <span
              className={cn(
                'flex aspect-square w-full max-w-11 items-center justify-center rounded-full',
                d.done && (goalMet ? 'bg-gold text-gold-foreground' : 'bg-success text-success-foreground'),
                !d.done && (d.isToday ? 'border-2 border-dashed border-accent' : d.isFuture ? 'bg-foreground/[0.05]' : 'bg-foreground/10')
              )}
            >
              {d.done && <Check className="h-5 w-5" strokeWidth={3} aria-hidden />}
              {rested(d) && <Moon className="h-4 w-4 text-muted-foreground" aria-hidden />}
              <span className="sr-only">
                {DAY_NAMES[i]}: {d.done ? 'treinou' : rested(d) ? 'descanso' : d.isToday ? 'hoje, ainda sem treino' : d.isFuture ? 'ainda vai chegar' : 'sem treino'}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
