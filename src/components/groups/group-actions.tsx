'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { GroupForm } from '@/components/groups/group-form';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { groupError, type GroupMember, type GroupSummary } from '@/lib/groups';
import { createClient } from '@/lib/supabase/client';
import { plural } from '@/lib/utils';

export function InviteToGroupButton({ group, code }: { group: GroupSummary; code: string }) {
  const text = `Entra no meu grupo ${group.name} no TreinaPro! A meta é ${plural(group.goal_days, 'treino')} por semana para cada um. 💪`;
  return (
    <Button size="lg" variant="accent" className="w-full" onClick={() => shareLink(text, `/grupo/${code}`)}>
      <UserPlus /> Chamar para o grupo
    </Button>
  );
}

type Confirm = { title: string; text: string; action: string; run: () => Promise<void> };

/** Sair do grupo e, para quem cuida dele: mudar a meta, tirar alguém, trocar o link e apagar. */
export function ManageGroupDialog({ group, members }: { group: GroupSummary; members: GroupMember[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const others = members.filter((m) => !m.is_me);

  async function run(request: PromiseLike<{ error: { message: string } | null }>, done: string, gone = false) {
    setBusy(true);
    const { error } = await request;
    setBusy(false);
    if (error) {
      toast.error(groupError(error.message));
      return;
    }
    setConfirm(null);
    toast.success(done);
    if (gone) {
      setOpen(false);
      router.push('/aluno/grupos');
    }
    router.refresh();
  }

  const askLeave = () =>
    setConfirm({
      title: `Sair de ${group.name}?`,
      text: !others.length
        ? 'Só você está no grupo, então ele será apagado.'
        : group.is_owner
          ? 'Quem está há mais tempo no grupo passa a cuidar dele. Para voltar, você precisa de um convite.'
          : 'Você deixa de ver o grupo, e ele deixa de ver você. Para voltar, você precisa de um convite.',
      action: 'Sair do grupo',
      run: () => run(createClient().rpc('rank_group_leave', { p_group: group.id }), `Você saiu de ${group.name}.`, true),
    });

  const askDelete = () =>
    setConfirm({
      title: `Apagar ${group.name}?`,
      text: 'O grupo some para todo mundo e não volta. Os treinos e os pontos de cada um continuam no rank.',
      action: 'Apagar grupo',
      run: () => run(createClient().rpc('rank_group_delete', { p_group: group.id }), 'Grupo apagado.', true),
    });

  const askRemove = (m: GroupMember) =>
    setConfirm({
      title: `Tirar ${m.display_name} do grupo?`,
      text: 'A pessoa não recebe aviso. O link de convite também muda, para ela não voltar pelo antigo.',
      action: 'Tirar do grupo',
      run: () => run(createClient().rpc('rank_group_remove', { p_member: m.id }), `${m.display_name} saiu do grupo.`),
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setConfirm(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-11 w-full">
          <Settings2 /> {group.is_owner ? 'Cuidar do grupo' : 'Sair do grupo'}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        {confirm ? (
          <>
            <DialogHeader>
              <DialogTitle className="break-words">{confirm.title}</DialogTitle>
              <DialogDescription>{confirm.text}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" className="h-11" disabled={busy} onClick={() => setConfirm(null)}>
                Voltar
              </Button>
              <Button variant="destructive" className="h-11" disabled={busy} onClick={confirm.run}>
                {confirm.action}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="break-words">{group.name}</DialogTitle>
              <DialogDescription>
                {group.is_owner ? 'Você cuida deste grupo.' : 'Você pode sair quando quiser.'}
              </DialogDescription>
            </DialogHeader>
            {group.is_owner && (
              <>
                <GroupForm current={group} onSaved={() => setOpen(false)} />
                {!!others.length && (
                  <section aria-label="Pessoas do grupo">
                    <h3 className="text-sm font-bold">Pessoas</h3>
                    <ul className="divide-y divide-border">
                      {others.map((m) => (
                        <li key={m.id} className="flex items-center gap-2 py-1">
                          <span className="min-w-0 flex-1 truncate font-bold">{m.display_name}</span>
                          <Button
                            variant="ghost"
                            className="h-11"
                            disabled={busy}
                            aria-label={`Tirar ${m.display_name} do grupo`}
                            onClick={() => askRemove(m)}
                          >
                            Tirar
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <div className="space-y-2 rounded-2xl bg-muted p-4">
                  <p className="text-sm text-muted-foreground">O link caiu em mãos erradas? Troque por um novo. Quem já entrou continua.</p>
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={busy}
                    onClick={() =>
                      run(
                        createClient().rpc('rank_group_code', { p_group: group.id, p_renew: true }),
                        'Link trocado. O antigo não funciona mais.'
                      )
                    }
                  >
                    Trocar o link
                  </Button>
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-11" disabled={busy} onClick={askLeave}>
                Sair do grupo
              </Button>
              {group.is_owner && (
                <Button variant="ghost" className="h-11 text-destructive hover:text-destructive" disabled={busy} onClick={askDelete}>
                  Apagar grupo
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
