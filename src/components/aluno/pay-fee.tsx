'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';

/** Copiar o Pix da cobrança e avisar que pagou. */
export function PayFee({ chargeId, code }: { chargeId: string; code: string | null }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code!);
      setCopied(true);
      toast.success('Pix copiado. Agora cole no app do seu banco.');
    } catch {
      setShowCode(true);
    }
  }

  async function inform() {
    setBusy(true);
    const { error } = await createClient().rpc('fee_inform', { p_charge: chargeId });
    setBusy(false);
    if (error) return void toast.error('Não foi possível avisar. Atualize a tela e tente de novo.');
    notifyServer('pagamento', [chargeId]);
    toast.success('Pronto! Seu personal vai confirmar.');
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {code && (
        <Button variant={copied ? 'outline' : 'accent'} size="lg" className="w-full" onClick={copy}>
          {copied ? <Check /> : <Copy />} {copied ? 'Copiar de novo' : 'Copiar código Pix'}
        </Button>
      )}
      {showCode && (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Segure o código abaixo para copiar:</p>
          <p className="select-all break-all rounded-xl bg-muted p-3 text-xs">{code}</p>
        </div>
      )}
      <Button variant={copied || !code ? 'accent' : 'outline'} size="lg" className="w-full" onClick={inform} disabled={busy}>
        Já paguei
      </Button>
    </div>
  );
}
