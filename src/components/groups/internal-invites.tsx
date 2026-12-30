'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Share2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { RankAvatar } from '@/components/rank/rank-avatar';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { groupError, type GroupSummary } from '@/lib/groups';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/lib/supabase/database.types';
import { plural } from '@/lib/utils';

type Functions = Database['public']['Functions'];
type Candidates = Functions['rank_group_candidates']['Returns'];

export function InviteToGroupButton({ group, code }: { group: GroupSummary; code: string }) {
  const [friends, setFriends] = useState<Candidates | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [query, setQuery] = useState('');
  const text = `Entra no meu grupo ${group.name} no TreinaPro! A meta é ${plural(group.goal_days, 'treino')} por semana para cada um. 💪`;

  async function load() {
    setFailed(false);
    setFriends(null);
    const { data, error } = await createClient().rpc('rank_group_candidates', { p_group: group.id });
    if (error) setFailed(true);
    else setFriends(data);
  }

  async function invite(friend: Candidates[number]) {
    setBusy(friend.friendship);
    const { error } = await createClient().rpc('rank_group_invite_friend', {
      p_group: group.id, p_friendship: friend.friendship,
    });
    setBusy(undefined);
    if (error) {
      toast.error(groupError(error.message));
      return load();
    }
    setFriends(list => list?.map(f => f.friendship === friend.friendship ? { ...f, pending: true } : f) ?? null);
    toast.success(`Convite enviado a ${friend.display_name} no TreinaPro.`);
  }

  const matches = friends?.filter(f => f.display_name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Dialog onOpenChange={open => { if (open) { setQuery(''); void load(); } }}>
      <DialogTrigger asChild>
        <Button size="lg" variant="accent" className="w-full"><UserPlus /> Chamar para o grupo</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Convidar amigos</DialogTitle>
          <DialogDescription>O convite para {group.name} aparece em Amigos e Grupos no TreinaPro.</DialogDescription>
        </DialogHeader>
        {failed ? <Button variant="outline" onClick={load}>Tentar carregar amigos novamente</Button>
          : !friends ? <p role="status">Carregando amigos…</p>
          : !friends.length ? (
            <div className="space-y-2 text-sm">
              <p>Não há amigos fora deste grupo para convidar.</p>
              <Link className="font-bold underline" href="/aluno/amigos">Adicionar amigos</Link>
            </div>
          ) : (
            <>
              <input type="search" aria-label="Filtrar amigos" placeholder="Buscar pelo apelido"
                className="h-11 w-full rounded-lg border bg-background px-3" value={query} onChange={e => setQuery(e.target.value)} />
              <ul className="max-h-[40dvh] divide-y overflow-y-auto">
                {matches?.map(f => (
                  <li key={f.friendship} className="flex items-center gap-2 py-2">
                    <RankAvatar name={f.display_name} photo={f.photo} className="h-9 w-9 bg-muted" />
                    <span className="min-w-0 flex-1 truncate font-bold">{f.display_name}</span>
                    <Button size="sm" className="h-11" disabled={f.pending || !!busy} onClick={() => invite(f)}>
                      {f.pending ? 'Enviado' : busy === f.friendship ? 'Enviando…' : 'Convidar'}
                    </Button>
                  </li>
                ))}
                {!matches?.length && <li className="py-3 text-sm">Nenhum amigo encontrado.</li>}
              </ul>
            </>
          )}
        <Button variant="outline" onClick={() => shareLink(text, `/grupo/${code}`)}>
          <Share2 /> Compartilhar link fora do app
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function IncomingInvites({ invites }: { invites: Functions['rank_group_inbox']['Returns'] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function respond(id: string, accept: boolean) {
    setBusy(true);
    const { data, error } = await createClient().rpc('rank_group_respond', { p_invite: id, p_accept: accept });
    setBusy(false);
    if (error) toast.error(groupError(error.message));
    else if (data) router.push(`/aluno/grupos/${data}`);
    else toast.success('Convite recusado.');
    router.refresh();
  }

  return (
    <section className="space-y-3 rounded-3xl bg-card p-5">
      <h2 className="font-display text-xl font-bold">Convites de grupo</h2>
      {invites.map(i => (
        <div key={i.id} className="space-y-2 break-words border-t pt-3">
          <p><strong>{i.sender}</strong> convidou você para <strong>{i.name}</strong>.</p>
          <p className="text-sm text-muted-foreground">Meta de {plural(i.goal_days, 'treino')} por semana por pessoa.</p>
          <div className="flex gap-2">
            <Button variant="accent" disabled={busy} onClick={() => respond(i.id, true)}>Aceitar</Button>
            <Button variant="ghost" disabled={busy} onClick={() => respond(i.id, false)}>Recusar</Button>
          </div>
        </div>
      ))}
    </section>
  );
}
