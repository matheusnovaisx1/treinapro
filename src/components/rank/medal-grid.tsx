import { Share2 } from 'lucide-react';
import { ShareCardDialog } from '@/components/rank/share-card';
import { StillMascot } from '@/components/ui/sport-mascots';
import { medal } from '@/lib/challenges';
import { MEDAL_POSE, medalCard } from '@/lib/rank-card';
import { MEDALS, RANK_RULES, seasonLabel } from '@/lib/rank';
import type { MedalKind } from '@/lib/supabase/database.types';
import { cn } from '@/lib/utils';

type Earned = { id: string; season: string; kind: string; place: number };

/** Uma peça por tipo de medalha: dourada se a pessoa já ganhou, apagada se ainda não. */
export function MedalGrid({
  earned,
  activeDays,
  name,
  friendCode,
}: {
  earned: Earned[];
  activeDays: number | null;
  name: string;
  friendCode?: string | null;
}) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-display text-xl font-extrabold">
          {earned.length ? `Você tem ${earned.length} medalha${earned.length === 1 ? '' : 's'}` : 'Suas medalhas'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {earned.length ? 'Tem mais em disputa todo mês.' : 'Conquiste a primeira.'} A entrega é no dia 3 do mês seguinte.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(MEDALS) as MedalKind[]).map((kind) => {
          const info = MEDALS[kind];
          const mine = earned.filter((m) => m.kind === kind);
          const showProgress = kind === 'constancia' && activeDays !== null;
          return (
            <li
              key={kind}
              className={cn('flex flex-col items-center rounded-lg border bg-card p-4 text-center', mine.length && 'border-2 border-gold')}
            >
              <span
                className={cn(
                  'relative flex h-28 w-28 items-center justify-center rounded-full border-4',
                  mine.length ? 'border-gold bg-gold/20' : 'border-dashed border-border bg-muted'
                )}
                aria-hidden
              >
                <StillMascot pose={MEDAL_POSE[kind]} className={cn('h-20 w-20', !mine.length && 'opacity-50 grayscale')} />
                {mine.length > 1 && (
                  <span className="absolute -right-2 -top-1 rounded-full bg-gold px-2 py-0.5 font-display text-xs font-extrabold text-gold-foreground">
                    ×{mine.length}
                  </span>
                )}
              </span>
              <p className="mt-3 text-sm font-bold leading-tight">{info.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{info.how}</p>
              {showProgress && (
                <div className="mt-3 w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-gold"
                      style={{ width: `${Math.min(100, (activeDays / RANK_RULES.consistencyDays) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-semibold">
                    {Math.min(activeDays, RANK_RULES.consistencyDays)} de {RANK_RULES.consistencyDays} dias
                  </p>
                </div>
              )}
              {!!mine.length && (
                <ul className="mt-3 space-y-0.5 text-xs font-semibold">
                  {mine.slice(0, 3).map((m) => (
                    <li key={m.id}>
                      {info.podium && medal(m.place)} {seasonLabel(m.season)}
                    </li>
                  ))}
                </ul>
              )}
              {!!mine.length && (
                <ShareCardDialog card={medalCard(name, { ...mine[0], kind })} code={friendCode}>
                  <button
                    type="button"
                    className="mt-auto flex h-11 items-center gap-1.5 px-3 text-sm font-bold"
                    aria-label={`Compartilhar a medalha ${info.label}`}
                  >
                    <Share2 className="h-4 w-4" aria-hidden /> Compartilhar
                  </button>
                </ShareCardDialog>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
