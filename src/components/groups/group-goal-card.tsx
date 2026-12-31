import { Check } from 'lucide-react';
import { CelebrateOnce } from '@/components/celebrate-once';
import { Progress } from '@/components/ui/progress';
import { GROUP_RULES, goalPercent, groupMessage, type GroupMember, type GroupSummary } from '@/lib/groups';
import { daysLeftInWeek, RANK_RULES } from '@/lib/rank';
import { plural } from '@/lib/utils';

/** Meta da semana: o total do grupo, a parte de cada pessoa e o recado do dia. */
export function GroupGoalCard({ group, members, week }: { group: GroupSummary; members: GroupMember[]; week: string }) {
  const daysLeft = daysLeftInWeek();
  const met = group.team_days >= group.team_goal;
  const byProgress = [...members].sort((a, b) => b.days - a.days);

  return (
    <section className="rounded-3xl bg-accent p-5 text-accent-foreground" aria-label="Meta da semana">
      {met && <CelebrateOnce id={`group-${group.id}-${week}`} />}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Meta da semana</h2>
        <p className="shrink-0 text-sm font-bold">{daysLeft === 1 ? 'Termina hoje!' : `Faltam ${daysLeft} dias`}</p>
      </div>
      <p className="font-display text-6xl font-extrabold leading-tight tabular-nums">
        {group.team_days}
        <span className="ml-2 text-xl">de {plural(group.team_goal, 'treino')}</span>
      </p>
      <Progress
        className="mt-2 h-4 bg-black/15 [&>div]:bg-accent-foreground"
        value={goalPercent(group.team_days, group.team_goal)}
        aria-label="Quanto da meta o grupo já fez"
      />
      <p className="mt-3 font-bold">{groupMessage(group, daysLeft)}</p>

      <ul className="mt-4 space-y-1.5" aria-label="Treinos de cada pessoa nesta semana">
        {byProgress.slice(0, 8).map((m) => (
          <Member key={m.id} member={m} />
        ))}
      </ul>
      {byProgress.length > 8 && (
        <details>
          <summary className="cursor-pointer py-3 text-sm font-bold">Ver as {byProgress.length} pessoas</summary>
          <ul className="space-y-1.5">
            {byProgress.slice(8).map((m) => (
              <Member key={m.id} member={m} />
            ))}
          </ul>
        </details>
      )}
      <p className="mt-3 text-xs font-semibold">
        Vale o dia com {RANK_RULES.minMinutes} minutos ou mais de treino. Cada pessoa soma até {GROUP_RULES.maxDaysPerPerson} dias.
      </p>
    </section>
  );
}

function Member({ member: m }: { member: GroupMember }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-black/10 px-3 py-2 text-sm font-bold">
      <span className="min-w-0 flex-1 truncate">{m.is_me ? 'Você' : m.display_name}</span>
      <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
        {m.days >= m.goal && <Check className="h-4 w-4" aria-label="Fez a parte dela" />}
        {m.days} de {m.goal}
      </span>
    </li>
  );
}
