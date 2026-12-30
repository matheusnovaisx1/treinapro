'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Swords, UserRoundCog, X } from 'lucide-react';
import { toast } from 'sonner';
import { DumbbellMascot } from '@/components/ui/mascot';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { shareLink } from '@/components/rank/share-link';
import { createClient } from '@/lib/supabase/client';
import { FRIEND_COOKIE, formatPoints, type Friend, type RankRow } from '@/lib/rank';

/** Aceitar, recusar e desfazer amizade; recarrega a página para o rank acompanhar. */
function useFriendAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run(action: 'rank_friend_accept' | 'rank_friend_remove', id: string, done: string) {
    setBusy(true);
    const { error } = await createClient().rpc(action, { p_id: id });
    setBusy(false);
    if (error) {
      toast.error('Não deu certo. Tente de novo.');
      return;
    }
    toast.success(done);
    router.refresh();
  }
  return { busy, run };
}

/** O link leva a um pedido de amizade, que quem convidou ainda precisa aceitar. */
export function ChallengeFriendsButton({ code, mine }: { code: string; mine?: RankRow }) {
  const text = mine
    ? `Estou em ${formatPoints(mine.place)}º no rank do DF com ${formatPoints(mine.points)} pontos. Duvido você me passar! 💪`
    : 'Entrei no rank de treinos do DF. Duvido você me passar! 💪';
  return (
    <Button size="lg" variant="accent" className="w-full" onClick={() => shareLink(text, `/amigo/${code}`)}>
      <Swords /> Desafiar um amigo
    </Button>
  );
}

export function FriendRequests({ requests }: { requests: Friend[] }) {
  const { busy, run } = useFriendAction();
  if (!requests.length) return null;
  return (
    <section aria-label="Pedidos de amizade" className="space-y-2">
      <h3 className="text-sm font-bold">Querem competir com você</h3>
      <ul className="space-y-1.5">
        {requests.map((f) => (
          <li key={f.id} className="flex items-center gap-2 rounded-2xl bg-muted py-2 pl-4 pr-2">
            <span className="min-w-0 flex-1 truncate font-bold">{f.display_name}</span>
            <Button
              size="sm"
              variant="accent"
              className="h-11"
              disabled={busy}
              onClick={() => run('rank_friend_accept', f.id, `${f.display_name} agora está no seu rank de amigos.`)}
            >
              <Check /> Aceitar
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-11 w-11"
              disabled={busy}
              aria-label={`Recusar ${f.display_name}`}
              onClick={() => run('rank_friend_remove', f.id, 'Pedido recusado.')}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NoFriendsYet() {
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <DumbbellMascot size={84} />
      <p className="max-w-xs text-sm text-muted-foreground">
        Mande o desafio pelo link ou busque pelo apelido. Quando o pedido for aceito, vocês aparecem aqui.
      </p>
    </div>
  );
}

/** Liga e desliga um aviso do rank no celular. */
function AlertSwitch({
  action,
  initial,
  title,
  text,
}: {
  action: 'rank_set_friend_alerts' | 'rank_set_cheer_alerts';
  initial: boolean;
  title: string;
  text: string;
}) {
  const router = useRouter();
  const [on, setOn] = useState(initial);

  async function toggle(next: boolean) {
    setOn(next);
    const { error } = await createClient().rpc(action, { p_on: next });
    if (error) {
      setOn(!next);
      toast.error('Não foi possível mudar os avisos. Tente de novo.');
      return;
    }
    router.refresh();
  }

  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-2xl bg-muted p-4">
      <span>
        <span className="block font-bold">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
      <Switch checked={on} onCheckedChange={toggle} />
    </label>
  );
}

export function ManageFriendsDialog({ friends, alertsOn, cheersOn }: { friends: Friend[]; alertsOn: boolean; cheersOn: boolean }) {
  const router = useRouter();
  const { busy, run } = useFriendAction();
  const [renewing, setRenewing] = useState(false);

  async function renew() {
    setRenewing(true);
    const { error } = await createClient().rpc('rank_friend_code', { p_renew: true });
    setRenewing(false);
    if (error) {
      toast.error('Não foi possível trocar o link. Tente de novo.');
      return;
    }
    toast.success('Link trocado. O antigo não funciona mais.');
    router.refresh();
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-11 w-full">
          <UserRoundCog /> Gerenciar amigos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Seus amigos no rank</DialogTitle>
          <DialogDescription>Quem você tirar daqui não recebe aviso.</DialogDescription>
        </DialogHeader>
        {!!friends.length && (
          <ul className="divide-y divide-border">
            {friends.map((f) => (
              <li key={f.id} className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{f.display_name}</span>
                  {f.status === 'enviado' && <span className="block text-xs text-muted-foreground">Esperando a pessoa aceitar</span>}
                </span>
                <Button
                  variant="ghost"
                  className="h-11"
                  disabled={busy}
                  aria-label={f.status === 'enviado' ? `Cancelar pedido para ${f.display_name}` : `Remover ${f.display_name}`}
                  onClick={() => run('rank_friend_remove', f.id, f.status === 'enviado' ? 'Pedido cancelado.' : 'Amigo removido.')}
                >
                  {f.status === 'enviado' ? 'Cancelar' : 'Remover'}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <AlertSwitch
          action="rank_set_friend_alerts"
          initial={alertsOn}
          title="Avisar quando um amigo me passar"
          text="No máximo um aviso por dia no celular, nunca à noite."
        />
        <AlertSwitch
          action="rank_set_cheer_alerts"
          initial={cheersOn}
          title="Avisar quando torcerem por mim"
          text="No máximo um aviso por hora no celular, nunca à noite."
        />
        <div className="space-y-2 rounded-2xl bg-muted p-4">
          <p className="text-sm text-muted-foreground">
            Seu link caiu em mãos erradas? Troque por um novo. Seus amigos atuais continuam.
          </p>
          <Button variant="outline" className="h-11" disabled={renewing} onClick={renew}>
            Trocar meu link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Aparece para quem abriu o link de um amigo e já está no rank. */
export function FriendInviteCard({ code, name, received }: { code: string; name: string; received: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function close() {
    document.cookie = `${FRIEND_COOKIE}=; path=/; max-age=0`;
    router.replace('/aluno/amigos', { scroll: false });
    router.refresh();
  }

  async function accept() {
    setBusy(true);
    const { data, error } = await createClient().rpc('rank_friend_request', { p_code: code });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes('TOO_MANY_FRIENDS')
          ? 'Um de vocês já chegou ao limite de 200 amigos.'
          : 'Não foi possível enviar o pedido. Tente de novo.'
      );
      return;
    }
    toast.success(data === 'amigos' ? `${name} agora está no seu rank de amigos.` : `Pedido enviado. Falta ${name} aceitar.`);
    close();
  }

  return (
    <section className="rounded-3xl bg-gold p-5 text-gold-foreground" aria-label="Convite de amigo">
      <h2 className="font-display text-2xl font-extrabold leading-tight">⚔️ {name} desafiou você</h2>
      <p className="mt-1 font-semibold">Entrem no rank um do outro e vejam quem treina mais.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="h-11 bg-black text-white hover:bg-black/85" disabled={busy} onClick={accept}>
          {received ? 'Aceitar o desafio' : 'Topar o desafio'}
        </Button>
        <Button variant="ghost" className="h-11 text-gold-foreground hover:bg-black/10 hover:text-gold-foreground" disabled={busy} onClick={close}>
          Agora não
        </Button>
      </div>
    </section>
  );
}
