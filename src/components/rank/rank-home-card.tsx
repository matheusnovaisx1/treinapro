import Link from 'next/link';
import { ArrowRight, Trophy } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { ManualTag } from '@/components/rank/manual-tag';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatPoints, rankMessage, type RankRow } from '@/lib/rank';
import { cn } from '@/lib/utils';

const PLACE = ['🥇', '🥈', '🥉'];

/** Rank na tela inicial: a posição da pessoa e quem está na frente, sem abrir a aba Rank. */
export function RankHomeCard({ rows, joined }: { rows: RankRow[] | null; joined: boolean }) {
  if (!rows) {
    return (
      <LinkCard
        href="/aluno/rank"
        tone="gold"
        icon={<Trophy className="h-5 w-5" />}
        title="Rank do DF"
        text="Treine pela sua região e ganhe medalhas"
      />
    );
  }

  const mine = rows.find((r) => r.is_me);
  const leaders = rows.filter((r) => r.n <= 3);

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-4">
          {mine && (
            <p className="shrink-0 rounded-lg bg-gold px-4 py-2 text-center text-gold-foreground">
              <span className="block font-display text-3xl font-extrabold leading-tight tabular-nums">
                {formatPoints(mine.place)}º
              </span>
              <span className="block text-xs font-bold">no DF</span>
            </p>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold leading-tight">
              {mine ? `Você tem ${formatPoints(mine.points)} pontos` : joined ? 'Você está no rank do DF' : 'Rank do DF'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {joined ? rankMessage(rows) : 'Treine, some pontos e ganhe medalhas. É de graça.'}
            </p>
          </div>
        </div>

        {leaders.length ? (
          <ol aria-label="Primeiros colocados do DF" className="space-y-1.5">
            {leaders.map((r) => (
              <li key={r.n}>
                <ProfileButton
                  code={r.profile_code}
                  name={r.display_name}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left',
                    r.is_me ? 'bg-accent/15 ring-2 ring-accent' : 'bg-muted/60'
                  )}
                >
                  <span className="text-xl" aria-hidden>
                    {PLACE[r.place - 1]}
                  </span>
                  <span className="sr-only">{r.place}º lugar</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{r.is_me ? 'Você' : r.display_name}</span>
                  {r.manual && <ManualTag />}
                  <span className="shrink-0 font-display text-sm font-extrabold tabular-nums">
                    {formatPoints(r.points)} <span className="text-xs font-normal text-muted-foreground">pts</span>
                  </span>
                </ProfileButton>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-md bg-muted/60 px-3 py-3 text-sm font-bold">
            Ninguém pontuou neste mês. O primeiro lugar está livre!
          </p>
        )}

        <Button asChild variant={joined ? 'secondary' : 'accent'} className="h-11 w-full">
          <Link href="/aluno/rank">
            {joined ? 'Ver o rank completo' : 'Entrar no rank'} <ArrowRight />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
