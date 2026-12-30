import { ManualTag } from '@/components/rank/manual-tag';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { cn } from '@/lib/utils';
import { formatPoints, PRIZE_ENABLED, type RankRow } from '@/lib/rank';

// Ouro usa a cor do tema; prata e bronze não existem nele.
const STEP = [
  { order: 'order-2', height: 'h-24', metal: 'bg-gold text-gold-foreground', avatar: 'h-16 w-16 text-2xl' },
  { order: 'order-1', height: 'h-16', metal: 'bg-[#c3cad6] text-[#232a36]', avatar: 'h-14 w-14 text-xl' },
  { order: 'order-3', height: 'h-12', metal: 'bg-[#d08a52] text-[#2a1608]', avatar: 'h-14 w-14 text-xl' },
];

/** Os três primeiros. Em empate, dois degraus podem mostrar a mesma posição. */
export function Podium({ rows }: { rows: RankRow[] }) {
  return (
    <ol className="grid grid-cols-3 items-end gap-2 pt-2">
      {rows.slice(0, 3).map((r, i) => {
        const step = STEP[i];
        const metal = STEP[Math.min(r.place, 3) - 1].metal;
        return (
          <li key={i} className={cn('min-w-0', step.order)}>
            <ProfileButton code={r.profile_code} name={r.display_name} className="flex w-full flex-col items-center text-center">
              <span className="h-7 text-xl" aria-hidden>
                {r.place === 1 && <span className="tp-pop inline-block">👑</span>}
              </span>
              <span
                className={cn(
                  'relative flex items-center justify-center rounded-full font-display font-extrabold ring-4 ring-card',
                  step.avatar,
                  metal,
                  r.is_me && 'ring-accent'
                )}
                aria-hidden
              >
                {r.display_name.charAt(0).toUpperCase()}
                {PRIZE_ENABLED && r.in_prize && <span className="absolute -bottom-1 -right-1 text-base">🎁</span>}
              </span>
              <span className="mt-2 w-full truncate text-sm font-bold">{r.is_me ? 'Você' : r.display_name}</span>
              {PRIZE_ENABLED && r.in_prize && <span className="sr-only">Concorre ao prêmio</span>}
              <span className="mb-2 text-xs tabular-nums text-muted-foreground">{formatPoints(r.points)} pts</span>
              {r.manual && (
                <span className="mb-2 flex">
                  <ManualTag />
                </span>
              )}
              <span
                className={cn(
                  'flex w-full items-start justify-center rounded-t-xl pt-2 font-display text-xl font-extrabold',
                  step.height,
                  metal
                )}
              >
                {r.place}º
              </span>
            </ProfileButton>
          </li>
        );
      })}
    </ol>
  );
}
