import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { GROUP_KINDS, goalPercent, type GroupSummary } from '@/lib/groups';
import { plural } from '@/lib/utils';

/** Meus grupos, cada um com o andamento da meta da semana. */
export function GroupList({ groups }: { groups: GroupSummary[] }) {
  return (
    <ul className="space-y-2">
      {groups.map((g) => (
        <li key={g.id}>
          <Link
            href={`/aluno/grupos/${g.id}`}
            className="tp-tap flex items-center gap-4 rounded-3xl border bg-card p-4 transition-colors hover:border-accent"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-2xl" aria-hidden>
              {GROUP_KINDS[g.kind].emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display font-bold">{g.name}</span>
              <span className="block text-sm text-muted-foreground">
                {plural(g.members, 'pessoa')} · {g.team_days >= g.team_goal ? 'meta batida 🎉' : `${g.team_days} de ${g.team_goal} treinos`}
              </span>
              <Progress className="mt-2" value={goalPercent(g.team_days, g.team_goal)} aria-label={`Meta da semana de ${g.name}`} />
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
