import { Check } from 'lucide-react';
import type { currentWeek } from '@/lib/utils';
import { cn } from '@/lib/utils';

const DAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

// A semana da pessoa: um círculo por dia, cheio nos dias em que ela treinou.
export function WeekStrip({
  week,
  target,
}: {
  week: ReturnType<typeof currentWeek>;
  target: number;
}) {
  const goalMet = target > 0 && week.workouts >= target;
  return (
    <section aria-label="Sua semana" className="rounded-3xl border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Sua semana</h2>
        <p className={cn('text-sm font-bold', goalMet ? 'text-gold' : 'text-muted-foreground')}>
          {goalMet ? 'Meta batida!' : target > 0 ? `${week.workouts} de ${target} treinos` : `${week.workouts} treinos`}
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5">
        {week.days.map((d, i) => (
          <li key={d.date} className="flex flex-col items-center gap-1.5">
            <span aria-hidden className={cn('text-xs font-bold', d.isToday ? 'text-accent' : 'text-muted-foreground')}>
              {d.letter}
            </span>
            <span
              className={cn(
                'flex aspect-square w-full max-w-11 items-center justify-center rounded-full',
                d.done && (goalMet ? 'bg-gold text-gold-foreground' : 'bg-success text-success-foreground'),
                !d.done && (d.isToday ? 'border-2 border-dashed border-accent' : d.isFuture ? 'bg-muted/50' : 'bg-muted')
              )}
            >
              {d.done && <Check className="h-5 w-5" strokeWidth={3} aria-hidden />}
              <span className="sr-only">
                {DAY_NAMES[i]}: {d.done ? 'treinou' : d.isToday ? 'hoje, ainda sem treino' : d.isFuture ? 'ainda vai chegar' : 'sem treino'}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
