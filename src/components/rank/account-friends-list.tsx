'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserMinus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';

export type AccountFriend = { id: string; display_name: string };

export function AccountFriendsList({ friends }: { friends: AccountFriend[] }) {
  const router = useRouter();
  const [items, setItems] = useState(friends);
  const [removing, setRemoving] = useState<AccountFriend | null>(null);
  const [busy, setBusy] = useState(false);

  async function removeFriend() {
    if (!removing || busy) return;
    setBusy(true);
    const { error } = await createClient().rpc('rank_friend_remove', { p_id: removing.id });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível desfazer a amizade. Tente de novo.');
      return;
    }
    setItems((current) => current.filter((friend) => friend.id !== removing.id));
    toast.success(removing.display_name + ' foi removido dos seus amigos.');
    setRemoving(null);
    router.refresh();
  }

  return (
    <section aria-label="Amigos" className="space-y-3 rounded-3xl bg-card p-5">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold">
        <Users className="h-5 w-5 text-accent" /> Amigos <span className="text-sm text-muted-foreground">({items.length})</span>
      </h2>
      {items.length ? (
        <ul className="divide-y divide-border">
          {items.map((friend) => (
            <li key={friend.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate font-semibold">{friend.display_name}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setRemoving(friend)}
                aria-label={'Desfazer amizade com ' + friend.display_name}
              >
                <UserMinus className="h-4 w-4" /> Desfazer amizade
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Você ainda não tem amigos no rank.</p>
          <Button asChild variant="outline" className="h-11">
            <Link href="/aluno/amigos">Encontrar amigos</Link>
          </Button>
        </div>
      )}

      <Dialog open={!!removing} onOpenChange={(open) => { if (!open && !busy) setRemoving(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desfazer amizade?</DialogTitle>
            <DialogDescription>
              {removing?.display_name} será removido da sua lista de amigos do rank. A pessoa não recebe aviso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRemoving(null)} disabled={busy}>Manter amizade</Button>
            <Button type="button" variant="destructive" onClick={removeFriend} disabled={busy}>Desfazer amizade</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
