import { Dumbbell, Flame, Trophy, type LucideIcon } from 'lucide-react';
import type { Achievement } from '@/lib/achievements';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = { streak: Flame, total: Dumbbell, record: Trophy };

function Medal({ id, label, locked = false }: { id: string; label: string; locked?: boolean }) {
  const [kind, value] = id.split('-');
  const Icon = ICONS[kind] ?? Trophy;
  return (
    <div className="flex w-[5.5rem] shrink-0 flex-col items-center gap-2 text-center">
      <span
        className={cn(
          'relative flex h-16 w-16 items-center justify-center rounded-full border-4',
          locked
            ? 'border-dashed border-border text-muted-foreground'
            : 'border-gold/50 bg-gold text-gold-foreground shadow-[0_4px_0_0_hsl(var(--gold-shadow))]'
        )}
      >
        <Icon className="h-7 w-7" />
        <span
          className={cn(
            'absolute -bottom-2 rounded-full px-2 font-display text-xs font-extrabold leading-5',
            locked ? 'bg-muted text-muted-foreground' : 'bg-gold-foreground text-gold'
          )}
        >
          {value}
        </span>
      </span>
      <span className={cn('text-xs font-semibold leading-tight', locked && 'text-muted-foreground')}>{label}</span>
    </div>
  );
}

// Medalhas ganhas primeiro e, no fim, a próxima ainda apagada.
export function AchievementShelf({
  achievements,
  next,
}: {
  achievements: Achievement[];
  next: { id: string; label: string; remaining: number } | null;
}) {
  return (
    <section aria-label="Conquistas" className="rounded-3xl border bg-card p-5">
      <h2 className="font-display text-lg font-bold">Conquistas</h2>
      <div className="-mx-5 mt-4 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[...achievements].reverse().map((a) => (
          <Medal key={a.id} id={a.id} label={a.label} />
        ))}
        {next && <Medal id={next.id} label={next.label} locked />}
      </div>
      {next && (
        <p className="mt-4 text-sm text-muted-foreground">
          {next.remaining === 1 ? 'Falta 1' : `Faltam ${next.remaining}`} para a próxima:{' '}
          <strong className="text-foreground">{next.label}</strong>
        </p>
      )}
    </section>
  );
}
