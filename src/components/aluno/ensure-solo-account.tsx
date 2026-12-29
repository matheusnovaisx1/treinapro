'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { LoadingAnimation } from '@/components/ui/loading-animation';

// Prepara a conta de quem treina sem personal e recarrega a tela em seguida.
export function EnsureSoloAccount() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const prepare = useCallback(async () => {
    setFailed(false);
    const res = await fetch('/api/solo', { method: 'POST' }).catch(() => null);
    if (res?.ok) router.refresh();
    else setFailed(true);
  }, [router]);

  useEffect(() => {
    prepare();
  }, [prepare]);

  if (!failed) return <LoadingAnimation label="Preparando sua conta…" />;
  return (
    <div className="space-y-3 py-20 text-center">
      <p className="text-sm text-muted-foreground">Não foi possível abrir o montador. Verifique sua internet.</p>
      <Button variant="accent" onClick={prepare}>
        Tentar de novo
      </Button>
    </div>
  );
}
