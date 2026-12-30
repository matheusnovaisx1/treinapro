import Link from 'next/link';
import { ChevronRight, Trophy } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { ManualTag } from '@/components/rank/manual-tag';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { Button } from '@/components/ui/button';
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
    <section aria-labelledby="rank-inicio" className="rounded-3xl border bg-card p-5">
      <Link href="/aluno/rank" className="tp-tap flex items-center gap-4">
        {mine && (
          <span className="shrink-0 font-display text-4xl font-black leading-none tracking-tight text-gold tabular-nums">
            {formatPoints(mine.place)}º
          </span>
        )}
        <span className="min-w-0 flex-1">
          <h2 id="rank-inicio" className="font-display text-lg font-bold leading-tight">
            {mine ? 'Seu lugar no DF' : joined ? 'Você está no rank do DF' : 'Rank do DF'}
          </h2>
          <span className="block text-sm text-muted-foreground">
            {joined ? rankMessage(rows) : 'Treine, some pontos e ganhe medalhas. É de graça.'}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>

      {leaders.length ? (
        <ol aria-label="Primeiros colocados do DF" className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">
          {leaders.map((r) => (
            <li key={r.n}>
              <ProfileButton
                code={r.profile_code}
                name={r.display_name}
                className={cn(
                  'flex h-full w-full flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-center',
                  r.is_me && 'bg-accent/15'
                )}
              >
                <span className="relative mb-1.5" aria-hidden>
                  <RankAvatar name={r.display_name} photo={r.photo} className="h-12 w-12 bg-muted text-lg" />
                  <span className="absolute -bottom-1.5 -right-2 text-xl leading-none">{PLACE[r.place - 1]}</span>
                </span>
                <span className="sr-only">{r.place}º lugar</span>
                <span className="w-full truncate text-sm font-bold">{r.is_me ? 'Você' : r.display_name}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{formatPoints(r.points)} pts</span>
                {r.manual && <ManualTag />}
              </ProfileButton>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 border-t pt-4 text-sm font-bold">Ninguém pontuou neste mês. O primeiro lugar está livre!</p>
      )}

      {!joined && (
        <Button asChild variant="accent" className="mt-4 h-11 w-full">
          <Link href="/aluno/rank">Entrar no rank</Link>
        </Button>
      )}
    </section>
  );
}
