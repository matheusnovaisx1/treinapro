'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';

/** Entrar no rank dos personais ou, já dentro, mudar o nome e sair. */
export function PersonalRankForm({ current, suggestedName }: { current: string | null; suggestedName: string }) {
  const router = useRouter();
  const [name, setName] = useState(current ?? suggestedName);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await createClient().rpc('rank_personal_join', { p_display_name: name });
    setSaving(false);
    if (error) {
      toast.error('Não foi possível salvar. Confira o nome e tente de novo.');
      return;
    }
    toast.success(current ? 'Nome atualizado.' : 'Você está no rank! Agora chame sua turma.');
    router.refresh();
  }

  async function leave() {
    setSaving(true);
    const { error } = await createClient().rpc('rank_personal_leave');
    setSaving(false);
    if (error) {
      toast.error('Não foi possível sair. Tente de novo.');
      return;
    }
    toast.success('Sua turma não aparece mais no rank. Você pode voltar quando quiser.');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="personal-rank-name">Nome que aparece no rank</Label>
        <Input
          id="personal-rank-name"
          required
          minLength={2}
          maxLength={40}
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Seu perfil mostra o nome, os pontos da turma, o total de alunos ativos, as avaliações e as regiões
          cadastradas na busca. Seus alunos ativos podem dar uma nota de 1 a 5 estrelas.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="accent" className="h-11" disabled={saving}>
          {current ? 'Salvar nome' : 'Aparecer no rank'}
        </Button>
        {current && (
          <Button type="button" variant="ghost" className="h-11" disabled={saving} onClick={leave}>
            Sair do rank
          </Button>
        )}
      </div>
    </form>
  );
}

export function CallClassButton() {
  return (
    <Button
      variant="secondary"
      className="h-11 w-full"
      onClick={() =>
        shareLink('Bora colocar nossa turma no topo do rank? Entra no rank do TreinaPro, treina e soma pontos para a gente:', '/aluno/rank')
      }
    >
      <Share2 /> Chamar minha turma
    </Button>
  );
}
