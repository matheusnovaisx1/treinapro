import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PhotoReports } from '@/components/photo-reports';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/server';
import { biggestDrop, compare, daysMeasured, FEW_PEOPLE, shortDay, type UsageReport } from '@/lib/usage';
import { cn, plural } from '@/lib/utils';

export const metadata: Metadata = { title: 'Números do app', robots: { index: false } };
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const PERIODS = [
  { key: '30', label: '30 dias', days: 30 },
  { key: '90', label: '90 dias', days: 90 },
  { key: 'tudo', label: 'Desde o início', days: null },
];

const JOURNEYS = [
  {
    key: 'solo',
    title: 'Quem treina sozinho',
    steps: ['Criou a conta', 'Escolheu um treino', 'Terminou o 1º treino', 'Treinou em outro dia'],
  },
  {
    key: 'students',
    title: 'Aluno de personal',
    steps: ['Criou a conta', 'Recebeu um treino', 'Terminou o 1º treino', 'Treinou em outro dia'],
  },
  {
    key: 'personals',
    title: 'Personal',
    steps: ['Criou a conta', 'Convidou um aluno', 'Aluno aceitou', 'Aluno tem treino', 'Aluno terminou um treino'],
  },
] as const;

function Tile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm font-bold">{label}</p>
      <p className="mt-1 font-display text-4xl font-extrabold">{value.toLocaleString('pt-BR')}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/** Barras deitadas: o tamanho é a parte da primeira etapa que chegou até ali. */
function Steps({ steps, counts, worst }: { steps: readonly string[]; counts: number[]; worst?: number }) {
  const top = Math.max(...counts, 1);
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={step}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className={cn(i === worst && 'font-bold')}>{step}</span>
            <span className="shrink-0 font-bold tabular-nums">{counts[i].toLocaleString('pt-BR')}</span>
          </div>
          <div aria-hidden className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(counts[i] / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Weeks({ weeks }: { weeks: NonNullable<UsageReport['weeks']> }) {
  const top = Math.max(...weeks.map((w) => w.people), 1);
  return (
    <ol className="flex items-end gap-2">
      {weeks.map((w, i) => (
        <li key={w.from} className="min-w-0 max-w-16 flex-1 text-center" title={`${shortDay(w.from)} a ${shortDay(w.to)}: ${plural(w.people, 'pessoa')}`}>
          <p className="text-sm font-bold">{w.people}</p>
          <div aria-hidden className="mt-1 flex h-28 items-end border-b">
            <div className="mx-auto w-full max-w-6 rounded-t bg-accent" style={{ height: `${(w.people / top) * 100}%` }} />
          </div>
          <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">{i === weeks.length - 1 ? 'hoje' : shortDay(w.to)}</p>
        </li>
      ))}
    </ol>
  );
}

export default async function NumerosPage(props: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo } = await props.searchParams;
  const period = PERIODS.find((p) => p.key === periodo) ?? PERIODS[0];

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirectTo=/numeros');

  // Para qualquer outra conta a página não existe. O banco confere de novo no relatório.
  const { data: owner } = await supabase.rpc('is_app_owner');
  if (!owner) notFound();

  const { data: report, error } = await supabase.rpc('usage_report', { p_days: period.days });
  const { data: reported } = await supabase.rpc('photo_reports_pending');
  if (error) console.error('Falha ao montar os números de uso:', error.message);

  return (
    <main className="min-h-screen bg-background">
      <div className="container max-w-3xl space-y-8 py-6 sm:py-8">
        <header>
          <Button variant="ghost" size="sm" className="-ml-3" asChild>
            <Link href="/personal/dashboard">
              <ArrowLeft className="h-4 w-4" /> Voltar ao app
            </Link>
          </Button>
          <h1 className="mt-2 font-display text-2xl font-bold">Números do app</h1>
          <p className="text-sm text-muted-foreground">Só você vê esta tela. Sua conta fica fora dos números.</p>
        </header>
        {!!reported?.length && <PhotoReports photos={reported} />}
        {report ? <Report report={report} period={period} /> : <p>Não foi possível carregar os números. Tente de novo em instantes.</p>}
      </div>
    </main>
  );
}

function Report({ report, period }: { report: UsageReport; period: (typeof PERIODS)[number] }) {
  const { totals, before } = report;
  const measured = daysMeasured(report);
  const accounts = totals.solo + totals.students + totals.personals;
  // Sem duas semanas medidas, a comparação sairia errada.
  const comparable = measured >= 14;

  return (
    <>
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Últimos 7 dias</h2>
        <div className="grid grid-cols-2 gap-3">
          <Tile
            label="Entraram no app"
            value={report.active[0]}
            note={comparable ? compare(report.active) : report.since ? `Medindo desde ${shortDay(report.since)}` : 'A medição começa na primeira visita'}
          />
          <Tile
            label="Voltaram"
            value={report.returned}
            note={
              comparable
                ? `De ${plural(report.active[1], 'pessoa')} que ${report.active[1] === 1 ? 'entrou' : 'entraram'} na semana anterior`
                : 'Aparece quando houver 2 semanas medidas'
            }
          />
          <Tile label="Contas novas" value={report.accounts[0]} note={compare(report.accounts)} />
          <Tile label="Treinos terminados" value={report.workouts[0]} note={compare(report.workouts)} />
        </div>
        <p className="text-sm text-muted-foreground">
          No total, o app tem {plural(accounts, 'conta')}: {totals.solo} de quem treina sozinho, {totals.students} de{' '}
          {totals.students === 1 ? 'aluno' : 'alunos'} com personal e {totals.personals} de personal.
        </p>
      </section>

      {!!report.weeks?.length && (
        <Card>
          <CardHeader>
            <CardTitle>Pessoas que entraram, por semana</CardTitle>
            <p className="text-sm text-muted-foreground">Cada barra soma 7 dias e mostra o último dia deles.</p>
          </CardHeader>
          <CardContent>
            <Weeks weeks={report.weeks} />
          </CardContent>
        </Card>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Onde as pessoas param</h2>
        <nav aria-label="Período" className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <Button key={p.key} size="sm" variant={p.key === period.key ? 'accent' : 'outline'} asChild>
              <Link href={`/numeros?periodo=${p.key}`} scroll={false} aria-current={p.key === period.key ? 'page' : undefined}>
                {p.label}
              </Link>
            </Button>
          ))}
        </nav>

        <Card>
          <CardHeader>
            <CardTitle>Antes de ter conta</CardTitle>
            <p className="text-sm text-muted-foreground">
              Visitas são contadas uma vez por dia em cada aparelho, sem saber de quem.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Steps
              steps={['Visitas à página inicial', 'Visitas ao cadastro', 'Contas criadas']}
              counts={[before.home, before.signup, before.accounts]}
            />
            <p className="text-sm text-muted-foreground">
              Quem vem por convite cria a conta sem passar pelas duas primeiras.
              {before.unfinished > 0 &&
                ` ${plural(before.unfinished, 'pessoa')} ${before.unfinished === 1 ? 'começou' : 'começaram'} o cadastro e não ${before.unfinished === 1 ? 'terminou' : 'terminaram'}.`}
            </p>
          </CardContent>
        </Card>

        {JOURNEYS.map(({ key, title, steps }) => {
          const counts = report[key];
          const drop = biggestDrop(counts);
          return (
            <Card key={key}>
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {!counts[0]
                    ? 'Nenhuma conta criada neste período.'
                    : drop
                      ? `Onde mais param: antes de “${steps[drop.step]}”. Foram ${drop.lost} de ${drop.of}.`
                      : 'Ninguém parou no caminho.'}
                  {counts[0] > 0 && counts[0] < FEW_PEOPLE && ' Ainda é pouca gente, então trate como pista.'}
                </p>
              </CardHeader>
              {counts[0] > 0 && (
                <CardContent>
                  <Steps steps={steps} counts={counts} worst={drop?.step} />
                </CardContent>
              )}
            </Card>
          );
        })}
      </section>
    </>
  );
}
