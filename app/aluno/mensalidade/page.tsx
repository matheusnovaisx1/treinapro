import type { Metadata } from 'next';
import Link from 'next/link';
import { Hourglass } from 'lucide-react';
import { PayFee } from '@/components/aluno/pay-fee';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { brl, dueText, feeStatus, monthName, shortDue } from '@/lib/fees';
import { pixCode } from '@/lib/pix';
import { createClient } from '@/lib/supabase/server';
import { cn, dayInBrasilia, formatDate } from '@/lib/utils';

export const metadata: Metadata = { title: 'Mensalidade' };

export default async function MensalidadePage() {
  const { data: fee, error } = await createClient().rpc('fee_mine');
  if (error) throw new Error(error.message);
  const today = dayInBrasilia(new Date());

  if (!fee) {
    return (
      <EmptyState emoji="💸" title="Nenhuma mensalidade por aqui" description="Quando seu personal cadastrar o valor, o Pix aparece nesta tela.">
        <Button variant="outline" asChild>
          <Link href="/aluno/dashboard">Voltar para o início</Link>
        </Button>
      </EmptyState>
    );
  }

  const rows = fee.charges.map((c) => ({ ...c, status: feeStatus(c, today) }));
  // A mais antiga primeiro: é a que precisa ser paga antes.
  const open = rows.filter((c) => !c.paid_at && !c.waived_at).reverse();
  const past = rows.filter((c) => c.paid_at || c.waived_at);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <header>
        <h1 className="font-display text-2xl font-bold">Mensalidade</h1>
        <p className="text-muted-foreground">
          {fee.amount_cents
            ? `${brl(fee.amount_cents)} para ${fee.personal_name ?? 'seu personal'}, todo dia ${fee.due_day}.`
            : `Com ${fee.personal_name ?? 'seu personal'}.`}
        </p>
      </header>

      {open.map((c) => (
        <section key={c.id} className="space-y-4 rounded-3xl border bg-card p-5">
          <div className="text-center">
            <h2 className="text-sm font-bold text-muted-foreground first-letter:uppercase">{monthName(c.month, today)}</h2>
            <p className="font-display text-4xl font-extrabold">{brl(c.amount_cents)}</p>
            <p className={cn('text-sm text-muted-foreground', c.status === 'atrasada' && 'font-medium text-destructive')}>
              {c.status === 'avisada' ? `Vencimento ${shortDue(c.due_on)}` : `${dueText(c.due_on, today)}, ${shortDue(c.due_on)}`}
            </p>
          </div>
          {c.status === 'avisada' ? (
            <p className="flex items-center justify-center gap-2 rounded-2xl bg-muted p-3 text-sm font-medium">
              <Hourglass className="h-4 w-4 shrink-0" /> Você avisou que pagou. Falta seu personal confirmar.
            </p>
          ) : (
            <>
              <PayFee chargeId={c.id} code={fee.pix ? pixCode({ ...fee.pix, cents: c.amount_cents }) : null} />
              <p className="text-center text-xs text-muted-foreground">
                {fee.pix
                  ? `No banco, escolha Pix copia e cola. Confira se quem recebe é ${fee.pix.name} antes de pagar.`
                  : 'Seu personal ainda não cadastrou o Pix. Combine pelo chat como pagar.'}
              </p>
            </>
          )}
        </section>
      ))}

      {!open.length && (
        <section className="rounded-3xl border bg-card p-6 text-center">
          <p className="text-4xl">✅</p>
          <h2 className="mt-2 font-display text-lg font-bold">Tudo em dia</h2>
          <p className="text-sm text-muted-foreground">Quando a próxima estiver perto de vencer, ela aparece aqui.</p>
        </section>
      )}

      {!!past.length && (
        <section className="space-y-2">
          <h2 className="px-1 font-display font-bold">Histórico</h2>
          <ul className="divide-y rounded-3xl border bg-card">
            {past.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-bold first-letter:uppercase">{monthName(c.month, today)}</p>
                  <p className="text-sm text-muted-foreground">{c.paid_at ? `Pago em ${formatDate(c.paid_at)}` : 'Não foi cobrada'}</p>
                </div>
                {c.paid_at && <p className="font-display font-extrabold">{brl(c.amount_cents)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="px-1 text-xs text-muted-foreground">
        O pagamento vai direto para seu personal. O TreinaPro não recebe nem guarda esse dinheiro.
      </p>
    </div>
  );
}
