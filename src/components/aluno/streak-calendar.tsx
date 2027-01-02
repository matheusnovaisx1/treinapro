'use client';

import { useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { streakMessage, type Streak } from '@/lib/streak';
import { dayInBrasilia, cn, plural } from '@/lib/utils';

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function shiftMonth(month: string, amount: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + amount, 1)).toISOString().slice(0, 7);
}

export function StreakCalendar({ streak, activeDays }: { streak: Streak; activeDays: string[] }) {
  const today = dayInBrasilia(new Date());
  const currentMonth = today.slice(0, 7);
  const recordedDays = activeDays.filter((day) => day <= today).sort();
  const earliestMonth = recordedDays[0]?.slice(0, 7) ?? currentMonth;
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(currentMonth);

  const [year, monthNumber] = visibleMonth.split('-').map(Number);
  const monthDate = new Date(visibleMonth + '-01T00:00:00.000Z');
  const formattedMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(monthDate);
  const monthLabel = formattedMonth.charAt(0).toUpperCase() + formattedMonth.slice(1);
  const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  const checked = new Set(recordedDays);
  const trainedThisMonth = recordedDays.filter((day) => day.slice(0, 7) === visibleMonth).length;
  const canGoPrevious = visibleMonth > earliestMonth;
  const canGoNext = visibleMonth < currentMonth;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setVisibleMonth(currentMonth);
          setOpen(true);
        }}
        className="mb-5 flex w-full items-center gap-4 rounded-xl border-0 border-b border-border bg-transparent p-0 pb-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label="Abrir calendário do histórico de treinos"
        aria-haspopup="dialog"
      >
        <span
          className={cn(
            'flex h-16 w-16 shrink-0 items-center justify-center rounded-full',
            streak.current ? 'bg-accent/15 text-accent' : 'bg-muted text-muted-foreground'
          )}
        >
          <Flame className={cn('h-9 w-9', streak.current && 'tp-flame fill-accent')} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl font-extrabold leading-tight">
            {streak.current ? plural(streak.current, 'dia') + ' em sequência' : 'Sua sequência'}
          </span>
          <span className={cn('mt-1 block text-sm', streak.lastChance ? 'font-bold' : 'text-muted-foreground')}>{streakMessage(streak)}</span>
          {streak.current > 1 && (
            <span className="mt-1 block text-sm font-bold text-gold">
              {streak.current >= streak.best ? 'É o seu recorde!' : 'Seu recorde: ' + plural(streak.best, 'dia')}
            </span>
          )}
        </span>
        <CalendarDays className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Histórico de treinos</DialogTitle>
            <DialogDescription>Confira os dias com treino registrado e navegue pelos meses anteriores.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10"
              onClick={() => setVisibleMonth(shiftMonth(visibleMonth, -1))}
              disabled={!canGoPrevious}
              aria-label="Ver mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h3 className="text-center font-display text-lg font-bold" aria-live="polite">{monthLabel}</h3>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10"
              onClick={() => setVisibleMonth(shiftMonth(visibleMonth, 1))}
              disabled={!canGoNext}
              aria-label="Ver próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <table className="w-full table-fixed" aria-label={'Treinos registrados em ' + monthLabel}>
            <thead>
              <tr>
                {WEEKDAYS.map((weekday) => <th key={weekday} scope="col" className="pb-2 text-center text-xs font-semibold text-muted-foreground">{weekday}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((day, columnIndex) => {
                    if (day === null) return <td key={'empty-' + rowIndex + '-' + columnIndex} aria-hidden="true" className="p-1" />;
                    const dayKey = visibleMonth + '-' + String(day).padStart(2, '0');
                    const hasWorkout = checked.has(dayKey);
                    const fullDate = day + ' de ' + monthLabel;
                    return (
                      <td key={dayKey} aria-label={fullDate + (hasWorkout ? ', treino registrado' : ', sem treino')} className="p-1 text-center">
                        <span
                          className={cn(
                            'mx-auto flex aspect-square min-h-10 w-full max-w-12 flex-col items-center justify-center rounded-xl text-sm font-semibold',
                            hasWorkout ? 'bg-success text-success-foreground' : 'bg-foreground/[0.05] text-muted-foreground'
                          )}
                        >
                          {day}
                          {hasWorkout && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-center text-sm text-muted-foreground">
            {trainedThisMonth
              ? trainedThisMonth + ' ' + (trainedThisMonth === 1 ? 'dia com treino registrado.' : 'dias com treino registrado.')
              : 'Nenhum treino registrado neste mês.'}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
