'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { callAi } from '@/lib/ai/errors';
import { Button } from '@/components/ui/button';

/** Usa o treino montado ou os ajustes sugeridos, e volta para Treinos. */
export function AiApplyButton({ id, label, done, prepare = false }: { id: string; label: string; done: string; prepare?: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function apply() {
    setSaving(true);
    // Conta nova: cria o vínculo da pessoa com ela mesma, como nos treinos prontos.
    if (prepare) await fetch('/api/solo', { method: 'POST' }).catch(() => null);
    const error = await callAi({ acao: 'aplicar', id });
    if (error) {
      setSaving(false);
      toast.error(error);
      return;
    }
    toast.success(done);
    router.push('/aluno/treinos');
    router.refresh();
  }

  return (
    <Button variant="accent" size="lg" className="w-full" onClick={apply} disabled={saving}>
      {saving && <Loader2 className="h-4 w-4 animate-spin" />} {label}
    </Button>
  );
}
