'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { REGION_KEY } from '@/lib/df-regions';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Region = { id: number; name: string };

// Entrar no rank, ou editar apelido/região e sair (quando `current` existe).
export function ParticipationForm({
  regions,
  current,
  suggestedName,
  onSaved,
}: {
  regions: Region[];
  current: { region_id: number; display_name: string } | null;
  suggestedName: string;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [regionId, setRegionId] = useState(current ? String(current.region_id) : '');
  const [name, setName] = useState(current?.display_name ?? suggestedName);
  const [accepted, setAccepted] = useState(!!current);
  const [saving, setSaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  // Sugere a região que a pessoa escolheu na página inicial, antes de ter conta.
  useEffect(() => {
    if (current) return;
    try {
      const saved = localStorage.getItem(REGION_KEY);
      if (saved && regions.some((r) => String(r.id) === saved)) setRegionId(saved);
    } catch {
      // Sem armazenamento, a pessoa escolhe na lista.
    }
  }, [current, regions]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.rpc('rank_join', { p_region_id: Number(regionId), p_display_name: name });
    setSaving(false);
    if (error) {
      toast.error(
        error.message.includes('REGION_LOCKED')
          ? 'Você já treinou neste mês. A região pode ser trocada no mês que vem.'
          : 'Não foi possível salvar. Tente de novo.'
      );
      return;
    }
    toast.success(current ? 'Dados do rank atualizados.' : 'Você está no rank! Agora é só treinar para somar pontos.');
    onSaved?.();
    router.refresh();
  }

  async function leave() {
    setSaving(true);
    const { error } = await supabase.rpc('rank_leave');
    setSaving(false);
    if (error) {
      toast.error('Não foi possível sair do rank. Tente de novo.');
      return;
    }
    setLeaveOpen(false);
    onSaved?.();
    toast.success('Você saiu do rank e seus pontos foram apagados.');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="rank-region">Sua região</Label>
        <select
          id="rank-region"
          required
          value={regionId}
          onChange={(e) => setRegionId(e.target.value)}
          className="h-11 w-full rounded-[0.875rem] border border-input bg-background px-3 text-base sm:text-sm"
        >
          <option value="" disabled>
            Escolha onde você mora
          </option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">Depois do primeiro treino do mês, a região só muda no mês seguinte.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rank-name">Apelido no rank</Label>
        <Input
          id="rank-name"
          required
          minLength={2}
          maxLength={24}
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {!current && (
        <label className="flex items-start gap-3 text-sm text-muted-foreground">
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
          />
          <span>
            Concordo em mostrar meu apelido, região, pontos, dias e minutos de treino, medalhas e o mês em que entrei no app
            para outros usuários. Minha foto só
            aparece se eu ligar. O app não usa GPS, e posso sair quando quiser. Se eu tiver um personal, meus pontos entram na média da turma dele, sem mostrar
            quem eu sou, e posso desligar isso.
          </span>
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="accent" disabled={saving}>
          {current ? 'Salvar' : 'Entrar no rank'}
        </Button>
        {current && (
          <Button type="button" variant="ghost" disabled={saving} onClick={() => setLeaveOpen(true)}>
            Sair do rank
          </Button>
        )}
      </div>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sair do rank?</DialogTitle>
            <DialogDescription>
              Seus pontos e medalhas do rank serão apagados e não voltam. Seu histórico de treinos continua igual.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setLeaveOpen(false)}>
              Continuar no rank
            </Button>
            <Button type="button" variant="destructive" disabled={saving} onClick={leave}>
              Sair e apagar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
