'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { JoinDialog } from '@/components/rank/rank-dialogs';
import { Button } from '@/components/ui/button';
import { GROUP_COOKIE, GROUP_KINDS, groupError, type GroupKind } from '@/lib/groups';
import { createClient } from '@/lib/supabase/client';
import { plural } from '@/lib/utils';

export type GroupInvite = { code: string; name: string; kind: GroupKind; goal_days: number; owner_name: string };

/** Convite de grupo esperando resposta. A pessoa só entra se aceitar aqui. */
export function GroupInviteCard({
  invite,
  joined,
  regions,
  suggestedName,
}: {
  invite: GroupInvite;
  joined: boolean; // já está no rank
  regions: { id: number; name: string }[];
  suggestedName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function forget() {
    document.cookie = `${GROUP_COOKIE}=; path=/; max-age=0`;
  }

  async function accept() {
    setBusy(true);
    const { data: id, error } = await createClient().rpc('rank_group_join', { p_code: invite.code });
    setBusy(false);
    if (error) {
      toast.error(groupError(error.message));
      return;
    }
    forget();
    toast.success(`Você entrou em ${invite.name}!`);
    router.push(`/aluno/grupos/${id}`);
    router.refresh();
  }

  function dismiss() {
    forget();
    router.replace('/aluno/grupos', { scroll: false });
    router.refresh();
  }

  return (
    <section className="rounded-3xl bg-gold p-5 text-gold-foreground" aria-label="Convite de grupo">
      <h2 className="break-words font-display text-2xl font-extrabold leading-tight">
        {GROUP_KINDS[invite.kind].emoji} {invite.owner_name} chamou você para {invite.name}
      </h2>
      <p className="mt-1 font-semibold">Meta do grupo: {plural(invite.goal_days, 'treino')} por pessoa a cada semana.</p>
      <p className="mt-2 text-sm">
        {joined
          ? 'Quem está no grupo vê seu apelido, seus pontos e quantos dias você treinou. Você pode sair quando quiser.'
          : 'Primeiro entre no rank, que é de graça. Depois é só aceitar o convite.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {joined ? (
          <Button className="h-11 bg-black text-white hover:bg-black/85" disabled={busy} onClick={accept}>
            Entrar no grupo
          </Button>
        ) : (
          <JoinDialog regions={regions} suggestedName={suggestedName} />
        )}
        <Button
          variant="ghost"
          className="h-11 text-gold-foreground hover:bg-black/10 hover:text-gold-foreground"
          disabled={busy}
          onClick={dismiss}
        >
          Agora não
        </Button>
      </div>
    </section>
  );
}
