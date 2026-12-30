import { StillMascot } from '@/components/ui/sport-mascots';
import { MEDAL_POSE } from '@/lib/rank-card';
import type { MedalKind } from '@/lib/supabase/database.types';
import { cn } from '@/lib/utils';

/** A peça redonda da medalha: dourada com quantas vezes foi ganha, ou apagada sem nenhuma. */
export function MedalBadge({ kind, count, small = false }: { kind: MedalKind; count: number; small?: boolean }) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-full border-4',
        small ? 'h-20 w-20' : 'h-28 w-28',
        count ? 'border-gold bg-gold/20' : 'border-dashed border-border bg-muted'
      )}
      aria-hidden
    >
      <StillMascot pose={MEDAL_POSE[kind]} className={cn(small ? 'h-14 w-14' : 'h-20 w-20', !count && 'opacity-50 grayscale')} />
      {count > 1 && (
        <span className="absolute -right-2 -top-1 rounded-full bg-gold px-2 py-0.5 font-display text-xs font-extrabold text-gold-foreground">
          ×{count}
        </span>
      )}
    </span>
  );
}
