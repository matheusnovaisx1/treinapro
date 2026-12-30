'use client';

import { useState } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ManualTag } from '@/components/rank/manual-tag';
import { Podium } from '@/components/rank/podium';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { Button } from '@/components/ui/button';
import { DumbbellMascot } from '@/components/ui/mascot';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { formatPoints, PRIZE_ENABLED, type RankRow } from '@/lib/rank';

const PREVIEW = 10;
const PAGE = 50;

/** Como buscar o resto da lista. Sem isto, `rows` já é a lista inteira. */
type Source = { p_season: string; p_region_id?: number; p_prize_only?: boolean };

/**
 * Pódio, lista até o 10º e, para quem está mais abaixo, a própria posição com as
 * vizinhas. O resto abre em partes, até a última posição.
 */
export function RankList({ rows, source, emptyText }: { rows: RankRow[]; source?: Source; emptyText: string }) {
  const [extra, setExtra] = useState<RankRow[]>([]);
  const [shown, setShown] = useState(PREVIEW);
  const [loading, setLoading] = useState(false);

  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <DumbbellMascot size={84} />
        <p className="max-w-xs text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }

  const byLine = new Map([...extra, ...rows].map((r) => [r.n, r]));
  const all = Array.from(byLine.values()).sort((a, b) => a.n - b.n);
  const total = rows[0].total;
  const mine = all.find((r) => r.is_me)?.n;
  const podium = all.length >= 3 && all[2].n === 3 ? 3 : 0;
  const visible = all.filter((r) => r.n > podium && (r.n <= shown || (mine && Math.abs(r.n - mine) <= 1)));

  async function showMore() {
    // A primeira vez só abre o que já veio com a página.
    const next = shown === PREVIEW ? PAGE : shown + PAGE;
    if (next > PAGE && source) {
      setLoading(true);
      const { data, error } = await createClient().rpc('rank_board_rows', { ...source, p_offset: shown, p_limit: PAGE });
      setLoading(false);
      if (error) {
        toast.error('Não foi possível carregar mais posições. Tente de novo.');
        return;
      }
      setExtra((prev) => [...prev, ...data]);
    }
    setShown(next);
  }

  return (
    <div className="space-y-3">
      {!!podium && <Podium rows={all} />}
      <ol className="space-y-1.5">
        {visible.map((r, i) => (
          <li key={r.n}>
            {r.n > (visible[i - 1]?.n ?? podium) + 1 && (
              <p className="py-1 text-center text-lg font-bold leading-none tracking-widest text-muted-foreground" aria-hidden>
                ···
              </p>
            )}
            <ProfileButton
              code={r.profile_code}
              name={r.display_name}
              className={cn(
                'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left',
                r.is_me ? 'bg-accent/15 ring-2 ring-accent' : 'bg-muted/60'
              )}
            >
              <span className="min-w-8 shrink-0 text-center font-display text-sm font-extrabold tabular-nums text-muted-foreground">
                {formatPoints(r.place)}º
              </span>
              <RankAvatar name={r.display_name} photo={r.photo} className="h-9 w-9 bg-card text-sm" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-bold">
                  <span className="max-w-full truncate">{r.display_name}</span>
                  {r.is_me && <span className="shrink-0 text-xs font-semibold text-muted-foreground">você</span>}
                  {r.manual && <ManualTag />}
                  {PRIZE_ENABLED && r.in_prize && (
                    <span className="shrink-0 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-gold-foreground">
                      🎁 Prêmio
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.active_days} dia{r.active_days === 1 ? '' : 's'} · {formatPoints(r.minutes)} min
                </span>
              </span>
              <span className="shrink-0 font-display font-extrabold tabular-nums">
                {formatPoints(r.points)} <span className="text-xs font-normal text-muted-foreground">pts</span>
              </span>
              {r.profile_code && <ChevronRight className="-mx-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
            </ProfileButton>
          </li>
        ))}
      </ol>
      {shown < total && (
        <Button variant="secondary" className="h-11 w-full" disabled={loading} onClick={showMore}>
          {loading && <Loader2 className="animate-spin" />}
          Ver mais posições
        </Button>
      )}
      {total > PREVIEW && (
        <p className="text-center text-xs text-muted-foreground">{formatPoints(total)} pessoas neste rank</p>
      )}
    </div>
  );
}
