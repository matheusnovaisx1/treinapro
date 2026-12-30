'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ProfileButton } from '@/components/rank/profile-dialog';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { Button } from '@/components/ui/button';
import { CHEER_KINDS, CHEERS, cheerText, friendWorkoutText, type Cheer, type FriendWorkout } from '@/lib/cheers';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import type { CheerKind } from '@/lib/supabase/database.types';
import { cn } from '@/lib/utils';

const PREVIEW = 5;

/** O último treino de cada amigo, com a reação de quem está vendo. */
export function FriendWorkouts({ workouts }: { workouts: FriendWorkout[] }) {
  const [all, setAll] = useState(false);
  return (
    <section aria-labelledby="treinos-amigos" className="rounded-3xl bg-card p-5">
      <h2 id="treinos-amigos" className="font-display text-xl font-extrabold">
        Torça pelos amigos
      </h2>
      {workouts.length ? (
        <ul className="mt-2 divide-y divide-border">
          {(all ? workouts : workouts.slice(0, PREVIEW)).map((w) => (
            <WorkoutRow key={`${w.id}:${w.day}`} workout={w} />
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">Quando um amigo pontuar no rank, o treino dele aparece aqui para você reagir.</p>
      )}
      {!all && workouts.length > PREVIEW && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setAll(true)}>
          Ver todos
        </Button>
      )}
    </section>
  );
}

function WorkoutRow({ workout }: { workout: FriendWorkout }) {
  const router = useRouter();
  const [kind, setKind] = useState(workout.my_kind);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = workout.display_name;

  async function react(next: CheerKind | null) {
    const before = kind;
    setKind(next);
    setOpen(false);
    setBusy(true);
    const { data, error } = await createClient().rpc('rank_cheer', { p_friendship: workout.id, p_day: workout.day, p_kind: next });
    setBusy(false);
    if (error) {
      setKind(before);
      if (/NOT_FRIENDS|NO_WORKOUT/.test(error.message)) {
        toast.error('Este treino não está mais disponível.');
        router.refresh();
      } else toast.error('Não foi possível enviar. Tente de novo.');
      return;
    }
    // Só a primeira reação avisa; trocar o emoji não.
    if (data && !before) {
      notifyServer('torcida', [data]);
      toast.success(`${name} vai ver sua torcida.`);
    }
  }

  return (
    <li className="py-2">
      <div className="flex items-center gap-3">
        <ProfileButton code={workout.profile_code} name={name} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl text-left">
          <RankAvatar name={name} photo={workout.photo} className="h-10 w-10 bg-foreground/10 text-sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{name}</span>
            <span className="block text-xs text-muted-foreground">{friendWorkoutText(workout)}</span>
          </span>
        </ProfileButton>
        <Button
          variant="secondary"
          className={cn('shrink-0', kind && 'w-14 bg-accent/15 px-0 text-xl')}
          disabled={busy}
          aria-expanded={open}
          aria-label={kind ? `Sua reação ao treino de ${name}: ${CHEERS[kind].label}. Trocar` : `Torcer por ${name}`}
          onClick={() => setOpen(!open)}
        >
          {kind ? CHEERS[kind].emoji : 'Torcer'}
        </Button>
      </div>
      {open && (
        <div role="group" aria-label={`Reagir ao treino de ${name}`} className="mt-2 grid grid-cols-4 gap-2">
          {CHEER_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={k === kind}
              // Tocar de novo na mesma tira a reação.
              onClick={() => react(k === kind ? null : k)}
              className={cn(
                'tp-tap flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-foreground/[0.07] px-1 py-2 text-center',
                k === kind && 'bg-accent/15 ring-2 ring-accent'
              )}
            >
              <span className="text-2xl leading-none" aria-hidden>
                {CHEERS[k].emoji}
              </span>
              <span className="text-[11px] font-bold leading-tight">{k === kind ? 'Tirar' : CHEERS[k].label}</span>
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

/** Quem torceu pela pessoa na última semana. Abrir a tela já marca como visto. */
export function CheersReceived({ cheers }: { cheers: Cheer[] }) {
  const [all, setAll] = useState(false);
  const sent = useRef(new Set<string>());

  useEffect(() => {
    const fresh = cheers.filter((c) => !c.seen && !sent.current.has(c.id)).map((c) => c.id);
    if (!fresh.length) return;
    fresh.forEach((id) => sent.current.add(id));
    // Se falhar, o aviso continua no Início e some na próxima visita.
    createClient().rpc('rank_cheers_seen', { p_ids: fresh }).then(() => {});
  }, [cheers]);

  if (!cheers.length) return null;
  const shown = all ? cheers : cheers.slice(0, 3);
  return (
    <section aria-labelledby="torcida-recebida" className="rounded-3xl bg-card p-5">
      <h2 id="torcida-recebida" className="font-display text-xl font-extrabold">
        Torceram por você
      </h2>
      <ul className="mt-2 space-y-3">
        {shown.map((c) => (
          <li key={c.id} className="flex items-center gap-3">
            <RankAvatar name={c.display_name} photo={c.photo} className="h-10 w-10 bg-foreground/10 text-sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{c.display_name}</span>
              <span className="block text-xs text-muted-foreground">{cheerText(c)}</span>
            </span>
            <span className="text-2xl" aria-hidden>
              {CHEERS[c.kind].emoji}
            </span>
          </li>
        ))}
      </ul>
      {!all && cheers.length > shown.length && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setAll(true)}>
          Ver todos
        </Button>
      )}
    </section>
  );
}
