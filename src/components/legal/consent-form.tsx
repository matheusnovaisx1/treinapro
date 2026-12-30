'use client';

import { useId, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ConsentKind } from '@/lib/consents';

/** Caixa de aceite (desmarcada por padrão) e botão que registra o consentimento. */
export function ConsentForm({ kind, label, submitLabel }: { kind: ConsentKind; label: ReactNode; submitLabel: string }) {
  const id = useId();
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleAccept() {
    setSaving(true);
    const res = await fetch('/api/consents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast.error('Não foi possível registrar. Tente novamente.');
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 text-sm">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
        />
        <label htmlFor={id}>{label}</label>
      </div>
      <Button variant="accent" className="w-full sm:w-auto" onClick={handleAccept} disabled={!checked || saving}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitLabel}
      </Button>
    </div>
  );
}
