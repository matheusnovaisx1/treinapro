'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, MessageCircle, MoreVertical } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { brl, dueText, feeStatus, monthName, reminderMessage, type FeePix, type FeeRow as Row } from '@/lib/fees';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { cn, formatDate } from '@/lib/utils';
import { whatsappLink } from '@/lib/whatsapp';

/** Uma cobrança na lista do personal, com o que dá para fazer com ela. */
export function FeeRow({ charge, pix, today }: { charge: Row; pix: FeePix | null; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const status = feeStatus(charge, today);
  const open = status === 'aberta' || status === 'atrasada';
  const otherMonth = charge.month.slice(0, 7) !== today.slice(0, 7);

  async function mark(action: 'pago' | 'dispensar' | 'desfazer', done?: string) {
    setBusy(true);
    const { error } = await createClient().rpc('fee_mark', { p_charge: charge.id, p_action: action });
    setBusy(false);
    if (error) return void toast.error('Não foi possível salvar. Tente de novo.');
    if (action === 'pago') notifyServer('pagamento', [charge.id]);
    // O aviso some sozinho, e com ele o "Desfazer": fica também no menu da linha.
    toast.success(done, action === 'desfazer' ? undefined : { action: { label: 'Desfazer', onClick: () => mark('desfazer', 'Desfeito.') } });
    router.refresh();
  }

  const message = reminderMessage(charge, pix, today);
  const whatsapp = charge.phone ? whatsappLink(charge.phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`;
  const detail =
    status === 'paga'
      ? `Pago em ${formatDate(charge.paid_at!)}`
      : status === 'dispensada'
        ? 'Não será cobrada'
        : status === 'avisada'
          ? 'Avisou que pagou. Confira no seu banco.'
          : dueText(charge.due_on, today);

  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{charge.name ?? 'Conta excluída'}</p>
          <p className={cn('text-sm text-muted-foreground', status === 'atrasada' && 'font-medium text-destructive')}>
            {otherMonth && status !== 'paga' && `${monthName(charge.month, today).replace(/^./, (l) => l.toUpperCase())}. `}
            {detail}
          </p>
        </div>
        <p className={cn('shrink-0 font-display font-extrabold', status === 'dispensada' && 'text-muted-foreground line-through')}>
          {brl(charge.amount_cents)}
        </p>
        {status !== 'avisada' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mr-2 -mt-2 shrink-0" disabled={busy} aria-label={`Mais opções de ${charge.name ?? 'conta excluída'}`}>
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {open ? (
                <DropdownMenuItem className="min-h-11" onSelect={() => mark('dispensar', 'Este mês não será cobrado.')}>
                  Não cobrar este mês
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem className="min-h-11" onSelect={() => mark('desfazer', 'Voltou para em aberto.')}>
                  Desfazer
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {(open || status === 'avisada') && (
        <div className="flex gap-2">
          <Button variant={status === 'avisada' ? 'accent' : 'outline'} className="flex-1" disabled={busy} onClick={() => mark('pago', 'Pagamento confirmado.')}>
            <Check /> {status === 'avisada' ? 'Confirmar' : 'Recebi'}
          </Button>
          {status === 'avisada' ? (
            <Button variant="outline" className="flex-1" disabled={busy} onClick={() => mark('desfazer', 'Voltou para em aberto.')}>
              Não caiu
            </Button>
          ) : (
            <Button variant="outline" className="flex-1" asChild>
              <a href={whatsapp} target="_blank" rel="noreferrer">
                <MessageCircle /> Lembrar
              </a>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
