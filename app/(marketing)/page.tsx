import Link from 'next/link';
import { ArrowRight, Check, ClipboardList, Dumbbell, LineChart, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ExerciseThumb } from '@/components/exercise-thumb';
import { UsagePing } from '@/components/usage-ping';
import { WeekStrip } from '@/components/aluno/week-strip';
import { WorkoutHero } from '@/components/aluno/workout-hero';
import { PLAN_TIERS } from '@/lib/plans';
import { formatCurrencyBRL } from '@/lib/utils';

const personalFeatures = [
  {
    icon: ClipboardList,
    title: 'Anamnese e avaliações',
    description: 'Envie o PAR-Q ou modelos próprios, receba fotos e medidas e acompanhe a evolução física do aluno.',
  },
  {
    icon: Dumbbell,
    title: 'Montador de treinos',
    description: 'Monte rotinas por dia da semana com os exercícios da biblioteca ou crie os seus.',
  },
  {
    icon: LineChart,
    title: 'Evolução em gráficos',
    description: 'Cargas, medidas e percentual de gordura em gráficos, atualizados a cada treino registrado.',
  },
  {
    icon: MessageSquare,
    title: 'Chat direto com o aluno',
    description: 'Tire dúvidas e ajuste treinos sem sair do aplicativo.',
  },
];

const trainingSteps = [
  { title: 'Escolha o treino', text: 'Pegue um pronto, para casa ou academia, ou monte o seu.' },
  { title: 'Marque o que fez', text: 'Anote a carga e siga o descanso no cronômetro.' },
  { title: 'Volte amanhã', text: 'Bata a meta da semana, mantenha a sequência e ganhe medalhas.' },
];

// Semana de exemplo para a ilustração do celular.
const sampleWeek = {
  workouts: 3,
  days: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((letter, i) => ({
    letter,
    date: String(i),
    done: [0, 1, 3].includes(i),
    isToday: i === 4,
    isFuture: i > 4,
  })),
};

const doors = {
  aluno: '/cadastro?tipo=aluno',
  personal: '/cadastro?tipo=personal',
};

/** Celular com as peças reais do aplicativo. É só ilustração. */
function PhonePreview() {
  return (
    <div
      role="img"
      aria-label="Tela inicial do aplicativo, com o treino do dia e a semana de treinos"
      className="mx-auto w-full max-w-[21rem] rounded-[2.75rem] border-[10px] border-muted bg-background p-3 pt-6 shadow-2xl"
    >
      <div aria-hidden className="pointer-events-none space-y-3">
        <WorkoutHero headingLevel="p" eyebrow="Treino de hoje" dayKey="B" title="Costas e bíceps" detail="6 exercícios">
          <span className="flex h-12 items-center justify-center rounded-2xl bg-accent-foreground font-extrabold text-accent">
            Iniciar treino
          </span>
        </WorkoutHero>
        <WeekStrip week={sampleWeek} target={4} />
        <div className="flex items-center gap-3 rounded-3xl border bg-card p-3">
          <ExerciseThumb category="Costas" />
          <div>
            <p className="font-display font-bold">Puxada frente</p>
            <p className="text-sm text-muted-foreground">4x12, pausa de 60s</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-background">
      <UsagePing page="inicio" />
      <header className="container flex h-20 items-center justify-between">
        <span className="font-display text-xl font-extrabold tracking-tight">
          Treina<span className="text-accent">Pro</span>
        </span>
        <Button variant="outline" asChild>
          <Link href="/login">Entrar</Link>
        </Button>
      </header>

      <section className="container grid gap-14 pb-20 pt-6 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pb-28 lg:pt-10">
        <div>
          <h1 className="!text-[2.75rem] font-display !font-black leading-[1.02] tracking-tight sm:!text-6xl lg:!text-7xl">
            Seu treino de hoje já está pronto.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Abra, treine e veja sua evolução. Sozinho ou com seu personal, no mesmo aplicativo.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="accent" asChild>
              <Link href={doors.aluno}>
                Quero treinar <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href={doors.personal}>Sou personal</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Grátis para quem treina. Não pede cartão.</p>
        </div>
        <PhonePreview />
      </section>

      <section className="bg-accent py-16 text-accent-foreground sm:py-24">
        <div className="container">
          <h2 className="max-w-xl font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Para quem quer treinar e não parar na segunda semana
          </h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {trainingSteps.map((step, i) => (
              <li key={step.title}>
                <span aria-hidden className="font-display text-6xl font-black leading-none">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-display text-xl font-extrabold">{step.title}</h3>
                <p className="mt-1 font-semibold">{step.text}</p>
              </li>
            ))}
          </ol>
          <Button size="lg" className="mt-10 bg-accent-foreground text-accent shadow-none hover:bg-accent-foreground/90" asChild>
            <Link href={doors.aluno}>Escolher meu treino</Link>
          </Button>
        </div>
      </section>

      <section className="container py-16 sm:py-24">
        <h2 className="max-w-xl font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Para o personal que quer saber quem treinou
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {personalFeatures.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-1 h-6 w-6 shrink-0 text-accent" aria-hidden />
              <div>
                <h3 className="font-display text-lg font-bold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{description}</p>
              </div>
            </div>
          ))}
        </div>
        <Button size="lg" variant="accent" className="mt-10" asChild>
          <Link href={doors.personal}>Criar conta de personal</Link>
        </Button>
      </section>

      {/* Pricing */}
      <section id="precos" className="border-t py-16 sm:py-24">
        <div className="container">
          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Planos para personal</h2>
          <p className="mt-3 text-lg text-muted-foreground">Comece com 1 aluno de graça, sem cartão. Quem treina não paga.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {PLAN_TIERS.map((plan) => (
              <Card key={plan.id} className={plan.id === 'pro' ? 'border-2 border-accent' : undefined}>
                <CardContent className="flex h-full flex-col p-6 pt-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-semibold">{plan.name}</h3>
                    {plan.id === 'pro' && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                        Mais popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {plan.studentLimit ? `Até ${plan.studentLimit} aluno${plan.studentLimit > 1 ? 's' : ''} ativo${plan.studentLimit > 1 ? 's' : ''}` : 'Alunos ilimitados'}
                  </p>
                  <p className="mt-4 font-display text-3xl font-bold">
                    {plan.price === 0 ? 'R$ 0' : formatCurrencyBRL(plan.price)}
                    {plan.price > 0 && <span className="text-base font-normal text-muted-foreground">/mês</span>}
                  </p>
                  <ul className="mt-6 flex-1 space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-success" /> {f}
                      </li>
                    ))}
                  </ul>
                  <Button variant={plan.id === 'free' ? 'outline' : 'accent'} className="mt-6 w-full" asChild>
                    <Link href="/cadastro?tipo=personal">{plan.id === 'free' ? 'Começar grátis' : `Assinar ${plan.name}`}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="container flex flex-col items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} TreinaPro.</span>
          <div className="flex items-center gap-4">
            <Link href="/termos" className="hover:underline">
              Termos de Uso
            </Link>
            <Link href="/privacidade" className="hover:underline">
              Privacidade
            </Link>
            <Link href="/cancelamento" className="hover:underline">
              Cancelamento
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
