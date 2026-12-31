'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { GroupForm } from '@/components/groups/group-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { groupError, type GroupMember, type GroupSummary } from '@/lib/groups';
import { createClient } from '@/lib/supabase/client';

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
      text: group.members === 1
        ? 'Só você está no grupo, então ele será apagado.'
        : group.is_owner && !others.some(m => m.is_owner)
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

  const askPromote = (m: GroupMember) =>
    setConfirm({
      title: `Tornar ${m.display_name} admin?`,
      text: 'Você continua como admin. Essa pessoa também poderá editar o grupo, promover ou remover pessoas, trocar o link e apagar o grupo.',
      action: 'Tornar admin',
      run: () => run(
        createClient().rpc('rank_group_promote', { p_group: group.id, p_member: m.id }),
        `${m.display_name} agora é admin do grupo.`
      ),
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
        <button
          type="button"
          aria-label={`${group.is_owner ? 'Editar' : 'Opções do'} grupo ${group.name}`}
          className="tp-tap inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg text-left hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="min-w-0 break-words">{group.name}</span>
          {group.is_owner ? (
            <Pencil aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>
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
                        <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                          <span className="w-full break-words font-bold sm:min-w-0 sm:flex-1">{m.display_name}</span>
                          {m.is_owner ? (
                            <span className="rounded-full bg-muted px-3 py-1 text-sm font-bold">Admin</span>
                          ) : (
                            <Button variant="outline" className="h-11" disabled={busy}
                              aria-label={`Tornar ${m.display_name} admin`} onClick={() => askPromote(m)}>
                              Tornar admin
                            </Button>
                          )}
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
