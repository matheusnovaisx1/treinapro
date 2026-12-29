import Link from 'next/link';
import { ManualTag } from '@/components/rank/manual-tag';
import { DumbbellMascot } from '@/components/ui/mascot';
import { formatPoints, PERSONAL_RULES, type PersonalRow } from '@/lib/rank';
import { cn } from '@/lib/utils';

const PLACE = ['🥇', '🥈', '🥉'];

/** Turmas dos personais que escolheram aparecer. Mostra só a média e quantos alunos contam. */
export function PersonalBoard({ rows, mineLabel, isPast }: { rows: PersonalRow[]; mineLabel: string; isPast: boolean }) {
  return (
    <div className="space-y-4">
      {rows.length ? (
        <ol className="space-y-1.5">
          {rows.map((r, i) => (
            <li
              key={i}
              className={cn('flex items-center gap-3 rounded-md px-3 py-2.5', r.is_mine ? 'bg-accent/15 ring-2 ring-accent' : 'bg-muted/60')}
            >
              <span className="w-9 shrink-0 text-center font-display text-sm font-extrabold tabular-nums text-muted-foreground">
                {PLACE[r.place - 1] ? (
                  <>
                    <span className="text-2xl" aria-hidden>
                      {PLACE[r.place - 1]}
                    </span>
                    <span className="sr-only">{r.place}º</span>
                  </>
                ) : (
                  `${r.place}º`
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.display_name}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                  {r.is_mine && <span className="font-bold text-foreground">{mineLabel} ·</span>}
                  {r.students} alunos
                  {r.manual && <ManualTag />}
                </span>
                {r.slug && (
                  <Link href={`/p/${r.slug}`} className="inline-block py-1.5 text-sm font-bold text-accent hover:underline">
                    Conhecer
                    <span className="sr-only"> {r.display_name}</span>
                  </Link>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-xl font-extrabold leading-none tabular-nums">
                  {formatPoints(Math.round(Number(r.score)))}
                </span>
                <span className="text-xs text-muted-foreground">nota</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <DumbbellMascot size={84} />
          <p className="max-w-xs text-sm text-muted-foreground">
            {isPast
              ? 'Nenhuma turma entrou na disputa neste mês.'
              : `Nenhuma turma na disputa ainda. A primeira aparece quando ${PERSONAL_RULES.minStudents} alunos do mesmo personal treinarem ${PERSONAL_RULES.minDays} dias no mês.`}
          </p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        A nota é a média de pontos dos alunos com {PERSONAL_RULES.minDays} dias ou mais de treino no mês, com um ajuste para o tamanho da
        turma não decidir sozinho. Nenhum aluno é identificado.
      </p>
    </div>
  );
}
