'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GROUP_KINDS, GROUP_RULES, groupError, type GroupKind } from '@/lib/groups';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type Current = { id: string; name: string; kind: GroupKind; goal_days: number };

const option = 'flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-transparent bg-foreground/[0.07] font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring';
const chosen = 'border-accent bg-accent text-accent-foreground';

/** Criar um grupo ou, com `current`, mudar nome, tipo e meta. */
export function GroupForm({ current, onSaved }: { current?: Current; onSaved?: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(current?.name ?? '');
  const [kind, setKind] = useState<GroupKind>(current?.kind ?? 'academia');
  const [goal, setGoal] = useState<number>(current?.goal_days ?? GROUP_RULES.defaultGoal);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const supabase = createClient();
    const args = { p_name: name, p_kind: kind, p_goal: goal };
    const { data: id, error } = current
      ? await supabase.rpc('rank_group_update', { p_group: current.id, ...args })
      : await supabase.rpc('rank_group_create', args);
    setBusy(false);
    if (error) {
      toast.error(groupError(error.message));
      return;
    }
    toast.success(current ? 'Grupo atualizado.' : 'Grupo criado! Agora chame a galera.');
    onSaved?.();
    if (id) router.push(`/aluno/grupos/${id}`);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="group-name">Nome do grupo</Label>
        <Input
          id="group-name"
          required
          minLength={2}
          maxLength={40}
          className="h-11"
          placeholder="Ex.: Família Silva"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">De onde é a turma?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(GROUP_KINDS) as GroupKind[]).map((k) => (
            <label key={k} className={cn(option, 'h-12 text-sm', kind === k && chosen)}>
              <input type="radio" name="group-kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              <span aria-hidden>{GROUP_KINDS[k].emoji}</span> {GROUP_KINDS[k].label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Quantos treinos por pessoa na semana?</legend>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={cn(option, 'h-12 font-display text-lg', goal === n && chosen)}>
              <input type="radio" name="group-goal" value={n} checked={goal === n} onChange={() => setGoal(n)} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          O grupo soma os treinos de todos. Quem treina a mais ajuda quem não conseguiu.
          {current && ' A mudança já vale para esta semana.'}
        </p>
      </fieldset>

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
        {current ? 'Salvar' : 'Criar grupo'}
      </Button>
    </form>
  );
}

export function CreateGroupButton({ variant = 'accent' }: { variant?: 'accent' | 'secondary' }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" variant={variant} className="w-full">
          <Plus /> Criar grupo
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Criar grupo</DialogTitle>
          <DialogDescription>Só entra quem receber o seu convite.</DialogDescription>
        </DialogHeader>
        <GroupForm onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
