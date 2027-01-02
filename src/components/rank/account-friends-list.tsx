'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserMinus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createClient } from '@/lib/supabase/client';

export type AccountFriend = {
  id: string;
  display_name: string;
  photo: string | null;
  place: number;
  points: number;
  groups: { id: string; name: string; place: number; points: number }[];
};

function formatPoints(points: number) {
  return new Intl.NumberFormat('pt-BR').format(points) + ' pts';
}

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
      toast.error('Não foi possível deixar de seguir esta pessoa. Tente de novo.');
      return;
    }
    setItems((current) => current.filter((friend) => friend.id !== removing.id));
    toast.success('Você deixou de seguir ' + removing.display_name + '.');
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
            <li key={friend.id} className="flex items-start gap-3 py-3">
              <Avatar className="mt-0.5 h-11 w-11 shrink-0">
                <AvatarImage src={friend.photo ?? undefined} alt={friend.display_name} />
                <AvatarFallback>{friend.display_name.trim().charAt(0).toUpperCase() || 'A'}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{friend.display_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {friend.place}º no ranking de amigos <span aria-hidden="true">·</span> {formatPoints(friend.points)}
                </p>
                {friend.groups.length > 0 && (
                  <ul aria-label={'Grupos em comum com ' + friend.display_name} className="mt-2 space-y-1 border-l-2 border-accent/30 pl-2.5">
                    {friend.groups.map((group) => (
                      <li key={group.id} className="flex items-start justify-between gap-2 text-xs">
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">{group.name}</span>
                        <span className="shrink-0 font-medium">{group.place}º esta semana <span className="text-muted-foreground">· {formatPoints(group.points)}</span></span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setRemoving(friend)}
                aria-label={'Deixar de seguir ' + friend.display_name}
                title={'Deixar de seguir ' + friend.display_name}
              >
                <UserMinus className="h-4 w-4" />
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
            <DialogTitle>Deixar de seguir?</DialogTitle>
            <DialogDescription>
              {removing?.display_name} será removido da sua lista de amigos do rank. A pessoa não recebe aviso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRemoving(null)} disabled={busy}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={removeFriend} disabled={busy}>Deixar de seguir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
