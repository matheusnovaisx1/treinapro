import { PageHeader } from '@/components/nav/page-header';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
import { FeeDialog } from '@/components/personal/fee-dialog';
import { FeeReminderSwitch } from '@/components/personal/fee-reminder-switch';
import { FeeRow } from '@/components/personal/fee-row';
import { InviteStudentDialog } from '@/components/personal/invite-student-dialog';
import { PixDialog } from '@/components/personal/pix-dialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { brl, feeStatus, monthName, shiftMonth, type FeePix, type FeeStatus } from '@/lib/fees';
import { paidPlansOpen } from '@/lib/plan-offer';
import { createClient } from '@/lib/supabase/server';
import { cn, dayInBrasilia } from '@/lib/utils';

export const metadata: Metadata = { title: 'Mensalidades' };

const GROUPS: { title: string; statuses: FeeStatus[] }[] = [
  { title: 'Para você confirmar', statuses: ['avisada'] },
  { title: 'Atrasadas', statuses: ['atrasada'] },
  { title: 'A vencer', statuses: ['aberta'] },
  { title: 'Pagas', statuses: ['paga'] },
  { title: 'Sem cobrança', statuses: ['dispensada'] },
];

export default async function MensalidadesPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const today = dayInBrasilia(new Date());
  const thisMonth = `${today.slice(0, 7)}-01`;
  const month = mes && /^20\d{2}-(0[1-9]|1[0-2])$/.test(mes) && `${mes}-01` < thisMonth ? `${mes}-01` : thisMonth;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: profile }, { data: settingsRows, error: settingsError }, { data: students, error: studentsError }, { data: charges, error: listError }] =
    await Promise.all([
      supabase.from('profiles').select('full_name, plan').eq('id', user!.id).single(),
      supabase.rpc('fee_settings_mine'),
      supabase.rpc('fee_students'),
      supabase.rpc('fee_list', { p_month: month }),
    ]);
  // Sem isto, uma falha pareceria "ninguém deve nada".
  const failed = settingsError ?? studentsError ?? listError;
  if (failed) throw new Error(failed.message);

  const settings = settingsRows?.[0];
  const pix: FeePix | null = settings?.pix_key
    ? { type: settings.pix_type!, key: settings.pix_key, name: settings.pix_name!, city: settings.pix_city! }
    : null;
  const rows = (charges ?? []).map((c) => ({ ...c, status: feeStatus(c, today) }));
  const sum = (statuses: FeeStatus[]) => rows.filter((r) => statuses.includes(r.status)).reduce((total, r) => total + r.amount_cents, 0);
  const late = sum(['atrasada']);
  const charging = (students ?? []).some((s) => s.amount_cents);

  const header = (
    <PageHeader
      title="Mensalidades"
      back={{ href: '/personal/mais', label: 'Perfil' }}
      text="Seus alunos pagam direto no seu Pix, sem taxa."
    />
  );

  if (!students?.length && !rows.length) {
    return (
      <div className="space-y-4">
        {header}
        <EmptyState emoji="💸" title="Convide seu primeiro aluno" description="Depois é só dizer o valor e o dia. O app lembra o aluno e mostra quem já pagou.">
          <InviteStudentDialog currentPlan={profile?.plan} paidOpen={paidPlansOpen()} />
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {header}

      {!pix && (
        <section className="space-y-4 rounded-3xl border-2 border-accent bg-card p-5">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display font-bold">Cadastre seu Pix</h2>
              <p className="text-sm text-muted-foreground">O aluno recebe o código pronto, com o valor certo, para colar no banco.</p>
            </div>
          </div>
          <PixDialog pix={null} suggestedName={profile?.full_name ?? ''}>
            <Button variant="accent" className="w-full">
              Cadastrar Pix
            </Button>
          </PixDialog>
        </section>
      )}

      {(charging || !!rows.length || month !== thisMonth) && (
        <section className="rounded-3xl bg-card">
          <div className="flex items-center justify-between p-2">
            <Button variant="ghost" size="icon" className="h-11 w-11" asChild>
              <Link href={`/personal/mensalidades?mes=${shiftMonth(month, -1).slice(0, 7)}`} aria-label="Mês anterior">
                <ChevronLeft />
              </Link>
            </Button>
            <h2 className="font-display font-bold first-letter:uppercase">{monthName(month, today)}</h2>
            {month < thisMonth ? (
              <Button variant="ghost" size="icon" className="h-11 w-11" asChild>
                <Link href={`/personal/mensalidades?mes=${shiftMonth(month, 1).slice(0, 7)}`} aria-label="Próximo mês">
                  <ChevronRight />
                </Link>
              </Button>
            ) : (
              <span className="w-11" />
            )}
          </div>
          <dl className="grid grid-cols-3 gap-2 px-4 pb-4 text-center">
            {[
              { label: 'Recebido', value: sum(['paga']), tone: 'text-success' },
              { label: 'A receber', value: sum(['aberta', 'avisada']), tone: '' },
              { label: 'Atrasado', value: late, tone: late ? 'text-destructive' : '' },
            ].map((t) => (
              <div key={t.label}>
                <dt className="text-xs text-muted-foreground">{t.label}</dt>
                <dd className={cn('font-display text-base font-extrabold sm:text-xl', t.tone)}>{brl(t.value)}</dd>
              </div>
            ))}
          </dl>
          {!rows.length && (
            <p className="border-t p-4 text-center text-sm text-muted-foreground">
              {month === thisMonth ? 'Nada para receber por enquanto. A primeira cobrança aparece perto do vencimento.' : 'Nenhuma cobrança neste mês.'}
            </p>
          )}
        </section>
      )}

      {GROUPS.map(({ title, statuses }) => {
        const group = rows.filter((r) => statuses.includes(r.status));
        if (!group.length) return null;
        return (
          <section key={title} className="space-y-2">
            <h2 className="px-1 font-display font-bold">
              {title} <span className="text-muted-foreground">{group.length}</span>
            </h2>
            <ul className="divide-y rounded-3xl bg-card">
              {group.map((c) => (
                <FeeRow key={c.id} charge={c} pix={pix} today={today} />
              ))}
            </ul>
          </section>
        );
      })}

      {month === thisMonth && !!students?.length && (
        <section className="space-y-2">
          <h2 className="px-1 font-display font-bold">Valor de cada aluno</h2>
          <ul className="divide-y rounded-3xl bg-card">
            {students.map((s) => (
              <li key={s.student_id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{s.name ?? 'Aluno'}</p>
                  <p className="text-sm text-muted-foreground">
                    {s.amount_cents ? `${brl(s.amount_cents)}, todo dia ${s.due_day}` : 'Sem mensalidade no app'}
                  </p>
                </div>
                {/* A chave refaz o formulário quando o valor muda. */}
                <FeeDialog key={`${s.amount_cents}-${s.due_day}`} student={s}>
                  <Button variant="outline" aria-label={`${s.amount_cents ? 'Mudar' : 'Definir'} mensalidade de ${s.name ?? 'aluno'}`}>
                    {s.amount_cents ? 'Mudar' : 'Definir'}
                  </Button>
                </FeeDialog>
              </li>
            ))}
          </ul>
        </section>
      )}

      {month === thisMonth && (pix || charging) && (
        <section className="divide-y rounded-3xl bg-card">
          <FeeReminderSwitch initial={settings?.auto_remind ?? true} />
          {pix && (
            <div className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold">Seu Pix</p>
                <p className="truncate text-sm text-muted-foreground">{pix.key}</p>
              </div>
              <PixDialog key={pix.key} pix={pix} suggestedName={profile?.full_name ?? ''}>
                <Button variant="outline">Trocar</Button>
              </PixDialog>
            </div>
          )}
        </section>
      )}

      <p className="px-1 text-xs text-muted-foreground">
        O TreinaPro não recebe nem confere os pagamentos. Confirme cada um olhando sua conta no banco.
      </p>
    </div>
  );
}
