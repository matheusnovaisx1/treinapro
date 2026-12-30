'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function RevokeHealthConsent() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function handleRevoke() {
    setSaving(true);
    const res = await fetch('/api/consents', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'dados_saude' }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast.error('Não foi possível retirar a autorização. Tente novamente.');
      return;
    }
    toast.success('Autorização retirada');
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={handleRevoke} disabled={saving}>
      Retirar autorização
    </Button>
  );
}
