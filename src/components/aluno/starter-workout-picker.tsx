'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronDown, Dumbbell, FileUp, Home, Loader2, Pencil, Plus, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { activateSoloWorkout } from '@/lib/solo-workout';
import { buildStarterDays, STARTER_PLANS, type StarterPlan } from '@/lib/starter-workouts';
import { formatScheme } from '@/lib/workout-format';
import { cn, plural } from '@/lib/utils';
import { ExerciseHowTo } from '@/components/exercise-how-to';
import { LinkCard } from '@/components/link-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function StarterWorkoutPicker({
  userId,
  exerciseIdByName,
  currentWorkout,
  ai = false,
}: {
  userId: string;
  exerciseIdByName: Record<string, string>;
  currentWorkout: { id: string; name: string } | null;
  /** Mostra o treino com IA. */
  ai?: boolean;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function choose(plan: StarterPlan) {
    setSavingId(plan.id);
    const res = await fetch('/api/solo', { method: 'POST' }).catch(() => null);
    const body = await res?.json().catch(() => null);
    const error = body?.studentId
      ? (
          await activateSoloWorkout(supabase, {
            userId,
            studentId: body.studentId,
            name: plan.name,
            days: buildStarterDays(plan, exerciseIdByName, () => crypto.randomUUID()),
          })
        ).error
      : new Error('Verifique sua internet e tente de novo.');

    if (error) {
      setSavingId(null);
      toast.error('Não foi possível salvar seu treino', { description: error.message });
      return;
    }
    toast.success('Treino escolhido! Bora começar 💪');
    router.push('/aluno/dashboard');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {ai && (
        <LinkCard
          href="/aluno/rotina/ia"
          icon={<Sparkles className="h-5 w-5" />}
          title="Criar com IA"
          text="Um treino para o seu objetivo, seu tempo e o que você tem."
        />
      )}
      <p className="rounded-2xl bg-muted p-4 text-sm">
        Estes treinos são sugestões gerais e ainda não foram revisados por um profissional de educação física. Se você
        sente dor, tem alguma lesão ou problema de saúde, fale com um médico ou profissional antes de começar.
      </p>
      {currentWorkout && (
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Seu treino atual</p>
              <p className="truncate font-semibold">{currentWorkout.name}</p>
            </div>
            <Button size="sm" variant="outline" asChild>
              <Link href={`/aluno/rotina/montar?editar=${currentWorkout.id}`}>
                <Pencil className="h-4 w-4" /> Editar
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex items-center gap-3 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <FileUp className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold leading-tight">Já tenho um treino</h2>
            <p className="text-sm text-muted-foreground">Traga o PDF do MFit ou de outro app.</p>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link href="/aluno/rotina/importar">Importar</Link>
          </Button>
        </CardContent>
      </Card>

      {STARTER_PLANS.map((plan) => {
        const open = openId === plan.id;
        const Icon = plan.place === 'casa' ? Home : Dumbbell;
        return (
          <Card key={plan.id}>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h2 className="font-display text-lg font-bold leading-tight">{plan.name}</h2>
                  <p className="text-sm text-muted-foreground">{plan.audience}</p>
                  <p className="text-xs text-muted-foreground">{plan.rhythm}</p>
                </div>
              </div>

              {open && (
                <div className="space-y-3">
                  {plan.days.map((day) => (
                    <div key={day.key} className="rounded-xl bg-muted p-3">
                      <p className="text-sm font-semibold">
                        {day.key}. {day.label}
                      </p>
                      <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                        {day.exercises.map((e) => (
                          <li key={e.name} className="flex items-center justify-between gap-3">
                            <span className="min-w-0">
                              <span className="block">{e.name}</span>
                              <span className="block text-xs">{formatScheme(e)}</span>
                            </span>
                            <ExerciseHowTo name={e.name} className="shrink-0 py-2" />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button variant="accent" onClick={() => choose(plan)} disabled={!!savingId}>
                  {savingId === plan.id && <Loader2 className="h-4 w-4 animate-spin" />} Usar este treino
                </Button>
                <Button variant="ghost" onClick={() => setOpenId(open ? null : plan.id)} aria-expanded={open}>
                  {open ? 'Esconder' : `Ver ${plural(plan.days.length, 'treino')}`}
                  <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Button variant="outline" className="w-full" asChild>
        <Link href="/aluno/rotina/montar">
          <Plus className="h-4 w-4" /> Montar meu próprio treino
        </Link>
      </Button>
    </div>
  );
}
