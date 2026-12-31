import { InviteButton } from '@/components/rank/rank-dialogs';
import { Card, CardContent } from '@/components/ui/card';
import { daysLeftInWeek, duelSide, formatPoints, RANK_RULES, type DuelRow } from '@/lib/rank';
import { cn } from '@/lib/utils';

type Names = Map<number, string>;

/** Duelo da semana da região da pessoa, o resultado do anterior e os outros duelos com placar. */
export function DuelCard({
  duels,
  last,
  me,
  names,
  regionName,
}: {
  duels: DuelRow[];
  last: DuelRow[];
  me: { points: number; wins: number; duels: number } | undefined;
  names: Names;
  regionName: string;
}) {
  const mine = duels.find((d) => d.my_side);
  if (!mine) return null;

  const daysLeft = daysLeftInWeek();
  const open = mine.score_1 !== null && mine.score_2 !== null;
  const mySide = duelSide(mine, mine.my_side!, names);
  const toMySide = mySide.startsWith('Time ') ? `o ${mySide}` : mySide;
  const teammates = (mine.my_side === 1 ? mine.side_1 : mine.side_2).flatMap((id) => names.get(id) ?? []);
  const others = duels.filter((d) => d !== mine && d.score_1 !== null && d.score_2 !== null);

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold">⚔️ Duelo da semana</h2>
          <p className="shrink-0 text-sm text-muted-foreground">{daysLeft === 1 ? 'Termina hoje!' : `Faltam ${daysLeft} dias`}</p>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
          <Side duel={mine} side={1} names={names} />
          <span className="self-center font-display text-lg font-extrabold text-muted-foreground" aria-label="contra">
            ×
          </span>
          <Side duel={mine} side={2} names={names} />
        </div>

        {open ? (
          <Tug duel={mine} />
        ) : (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm">
            O placar abre quando {RANK_RULES.minRegionParticipants} pessoas de cada lado pontuarem na semana.
          </p>
        )}

        <p className="font-bold">
          {me?.points
            ? `Você já somou ${formatPoints(me.points)} pontos para ${toMySide} nesta semana.`
            : `Treine ${RANK_RULES.minMinutes} minutos e ajude ${toMySide} a vencer.`}
        </p>
        {teammates.length > 1 && (
          <details>
            <summary className="cursor-pointer py-1 text-sm font-bold">Quem está no {mySide}</summary>
            <p className="pt-1 text-sm text-muted-foreground">
              {teammates.join(', ')}. Cada região ganha o próprio duelo quando tiver {RANK_RULES.minRegionParticipants} inscritos no começo
              da semana.
            </p>
          </details>
        )}

        <InviteButton regionName={regionName} />

        <LastResult duel={last.find((d) => d.my_side)} names={names} />
        {!!me?.wins && (
          <p className="text-sm text-muted-foreground">
            {regionName} venceu {me.wins} de {me.duels} {me.duels === 1 ? 'duelo' : 'duelos'} até agora.
          </p>
        )}

        {!!others.length && (
          <details>
            <summary className="cursor-pointer py-1 text-sm font-bold">Outros duelos da semana</summary>
            <ul className="space-y-1.5 pt-2">
              {others.map((d) => (
                <li key={d.duel} className="flex items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate text-right font-bold">{duelSide(d, 1, names)}</span>
                  <span className="shrink-0 font-display font-extrabold tabular-nums">
                    {score(d.score_1)} × {score(d.score_2)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold">{duelSide(d, 2, names)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="text-xs text-muted-foreground">
          A nota é a média de pontos por inscrito de cada lado. O adversário muda toda segunda-feira.
        </p>
      </CardContent>
    </Card>
  );
}

const score = (n: number | null) => (n === null ? '?' : formatPoints(Math.round(Number(n))));

function Side({ duel, side, names }: { duel: DuelRow; side: 1 | 2; names: Names }) {
  const mine = duel.my_side === side;
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center rounded-lg px-2 py-4 text-center',
        mine ? 'bg-accent text-accent-foreground' : 'bg-muted'
      )}
    >
      <p className="w-full hyphens-auto break-words text-sm font-bold leading-tight">{duelSide(duel, side, names)}</p>
      <p className="font-display text-4xl font-extrabold leading-tight tabular-nums">{score(side === 1 ? duel.score_1 : duel.score_2)}</p>
      <p className="text-xs font-bold">{mine ? 'seu lado' : 'rival'}</p>
    </div>
  );
}

/** Cabo de guerra: quanto da soma das notas é de cada lado. */
function Tug({ duel }: { duel: DuelRow }) {
  const a = Number(duel.score_1);
  const b = Number(duel.score_2);
  const share = a + b > 0 ? (a / (a + b)) * 100 : 50;
  return (
    <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
      <div className={duel.my_side === 1 ? 'bg-accent' : 'bg-muted-foreground/50'} style={{ width: `${share}%` }} />
      <div className={cn('flex-1', duel.my_side === 2 ? 'bg-accent' : 'bg-muted-foreground/50')} />
    </div>
  );
}

function LastResult({ duel, names }: { duel: DuelRow | undefined; names: Names }) {
  if (!duel || duel.score_1 === null || duel.score_2 === null) return null;
  const line = `${duelSide(duel, 1, names)} ${score(duel.score_1)} × ${score(duel.score_2)} ${duelSide(duel, 2, names)}`;
  const title = !duel.closed
    ? 'Semana passada: resultado parcial, fecha na quarta'
    : duel.winner === 0
      ? 'Semana passada: empate'
      : duel.winner === duel.my_side
        ? '🎉 Seu lado venceu a semana passada'
        : 'Seu lado perdeu a semana passada. Hora do troco!';
  return (
    <div className="rounded-2xl bg-muted px-4 py-3">
      <p className="font-bold">{title}</p>
      <p className="text-sm tabular-nums text-muted-foreground">{line}</p>
    </div>
  );
}
