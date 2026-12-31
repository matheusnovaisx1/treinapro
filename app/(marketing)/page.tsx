import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Download } from 'lucide-react';
import { DemoCard } from '@/components/marketing/demo-card';
import { InstalledAppRedirect } from '@/components/marketing/installed-app-redirect';
import { RegionPicker } from '@/components/marketing/region-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MovingMascot, StillMascot } from '@/components/ui/sport-mascots';
import { UsagePing } from '@/components/usage-ping';
import { COMPANY, legalReady } from '@/lib/legal';
import { demoFor, EXERCISE_DEMOS } from '@/lib/exercise-demos';
import { paidPlansOpen } from '@/lib/plan-offer';
import { getPlanTier, PLAN_TIERS } from '@/lib/plans';
import { RANK_RULES } from '@/lib/rank';
import { formatCurrencyBRL, plural } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Qual região do DF treina mais? | TreinaPro',
  description:
    'Treine, some pontos e coloque a sua no topo do rank. Treinos prontos e grátis. É personal? Monte treinos e acompanhe seus alunos.',
};

const signup = {
  aluno: '/cadastro?tipo=aluno',
  personal: '/cadastro?tipo=personal',
};

const freeStudents = plural(getPlanTier('free').studentLimit ?? 1, 'aluno');
// Sem o Stripe configurado ninguém consegue assinar, então a página só oferece o grátis.
const showPaidPlans = paidPlansOpen();

const demos = [
  { name: 'Agachamento livre', detail: 'Pernas' },
  { name: 'Flexão de braço', detail: 'Peito e braços' },
  { name: 'Puxada frente', detail: 'Costas' },
  { name: 'Pular corda', detail: 'Aeróbico' },
];

const personalFeatures = [
  'Treinos prontos ou seus, salvos como modelo',
  'Cargas e medidas em gráficos',
  'Anamnese e avaliação pelo celular',
  'Chat separado do seu WhatsApp',
];

const sampleStudents = [
  { initial: 'M', name: 'Marina', status: 'Treinou há 8 dias', active: false },
  { initial: 'R', name: 'Rafael', status: 'Treinou ontem', active: true },
  { initial: 'J', name: 'Júlia', status: 'Treinou hoje', active: true },
];

const questions: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: 'Quanto custa para treinar?',
    a: 'Nada. Treinos, sequência e rank são grátis para quem treina, e não pedimos cartão.',
  },
  {
    q: 'Preciso ter personal?',
    a: 'Não. Escolha um treino pronto, para casa ou academia, ou monte o seu. Se depois um personal convidar você, seus treinos vão junto.',
  },
  {
    q: 'Como meus treinos viram pontos?',
    a: 'Entre no rank e registre o que treinou e por quantos minutos. Não precisa de relógio. Durante os testes, esses pontos aparecem com a marca “manual” e não valem as medalhas do rank.',
  },
  {
    q: 'Como funciona o duelo entre as regiões?',
    a: `Toda segunda o app escolhe quem enfrenta quem, e o duelo vai até domingo. Vale a média de pontos por inscrito, então região pequena também ganha. Contam seus ${RANK_RULES.bestDaysPerWeek} melhores dias da semana, com ${RANK_RULES.minMinutes} minutos ou mais. Região com menos de ${RANK_RULES.minRegionParticipants} inscritos joga em um time com outras.`,
  },
  {
    q: 'O que os outros veem de mim no rank?',
    a: 'O apelido que você escolher, sua região, seus pontos, medalhas, dias e minutos de treino e o mês em que entrou no app. A foto é opcional. O app não usa GPS, e você pode sair do rank quando quiser.',
  },
  {
    q: 'Tem aplicativo para baixar?',
    a: 'Sim, pelo nosso site e sem passar pela loja. O ícone fica junto dos outros apps, e as versões novas chegam sozinhas.',
    link: { href: '/baixar', label: 'Baixar o app' },
  },
];

const bandButton = 'bg-accent-foreground text-accent shadow-none hover:bg-accent-foreground/90';
const heading = 'font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl';

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-background">
      <InstalledAppRedirect />
      <UsagePing page="inicio" />
      <header className="container flex h-20 items-center justify-between gap-3">
        <span className="font-display text-xl font-extrabold tracking-tight">
          Treina<span className="text-accent">Pro</span>
        </span>
        <Button variant="outline" asChild>
          <Link href="/login">Entrar</Link>
        </Button>
      </header>

      <section className="container grid gap-10 pb-12 pt-4 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14 lg:pb-24">
        <div>
          <h1 className="!text-[2.75rem] font-display !font-black leading-[1.02] tracking-tight sm:!text-6xl lg:!text-7xl">
            Qual região do DF treina mais?
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Treine, some pontos e coloque a sua no topo do rank. É de graça.
          </p>
          <Button size="lg" variant="accent" className="mt-7 w-full sm:w-auto" asChild>
            <Link href={signup.aluno}>
              Quero treinar <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
          <div className="mt-3 flex justify-center gap-x-6 font-bold sm:justify-start">
            <a href="#personal" className="flex min-h-11 items-center hover:underline">
              Sou personal
            </a>
            {/* Link comum, e não <Link>: o Android só oferece a instalação quando a página carrega inteira. */}
            <a href="/baixar" className="flex min-h-11 items-center gap-2 text-accent hover:underline">
              <Download className="h-5 w-5" aria-hidden /> Baixar o app
            </a>
          </div>
        </div>
        <RegionPicker signupHref={signup.aluno} />
      </section>

      <section className="bg-accent py-12 text-accent-foreground sm:py-20">
        <div className="container">
          <h2 className={heading}>Toda semana tem duelo</h2>
          <p className="mt-3 max-w-xl text-lg font-semibold">
            Sua região contra outra, de segunda a domingo. Com {RANK_RULES.minMinutes} minutos de treino no dia, você já ajuda a sua.
          </p>
          <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-end gap-1 rounded-3xl bg-background px-2 pt-6 text-foreground sm:gap-6 sm:px-10">
            <div className="flex flex-col items-center">
              <p className="text-center font-display text-lg font-extrabold leading-tight sm:text-4xl">Time Fogo</p>
              <MovingMascot sport="corrida" className="w-full max-w-60" />
            </div>
            <span className="self-center font-display text-5xl font-black text-accent sm:text-8xl" aria-label="contra">
              ×
            </span>
            <div className="flex flex-col items-center">
              <p className="text-center font-display text-lg font-extrabold leading-tight sm:text-4xl">Time Raio</p>
              <MovingMascot sport="corda" className="w-full max-w-60" />
            </div>
          </div>
          <Button size="lg" className={`mt-8 w-full sm:w-auto ${bandButton}`} asChild>
            <Link href={signup.aluno}>Entrar na disputa</Link>
          </Button>
        </div>
      </section>

      <section className="container py-12 sm:py-20">
        <h2 className={`max-w-2xl ${heading}`}>O treino já vem pronto</h2>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Para casa ou academia, com o movimento de {Object.keys(EXERCISE_DEMOS).length} exercícios.
        </p>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {demos.map(({ name, detail }) => (
            <DemoCard key={name} name={name} detail={detail} demo={demoFor(name)!} />
          ))}
        </ul>
        <Button size="lg" variant="accent" className="mt-8 w-full sm:w-auto" asChild>
          <Link href={signup.aluno}>Escolher meu treino</Link>
        </Button>
      </section>

      <section id="personal" className="scroll-mt-4 border-t bg-card py-12 sm:py-20">
        <div className="container">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <h2 className={heading}>Personal: saiba quem treinou</h2>
              <p className="mt-4 max-w-xl text-lg text-muted-foreground">
                Convide pelo WhatsApp e o treino aparece no celular do aluno.
              </p>
              <ul className="mt-5 space-y-2 font-semibold">
                {personalFeatures.map((text) => (
                  <li key={text} className="flex items-center gap-3">
                    <Check className="h-5 w-5 shrink-0 text-accent" aria-hidden /> {text}
                  </li>
                ))}
              </ul>
              <Button size="lg" variant="accent" className="mt-7 w-full sm:w-auto" asChild>
                <Link href={signup.personal}>
                  Criar conta de personal <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <p className="mt-4 text-sm text-muted-foreground">Grátis com {freeStudents}, sem cartão.</p>
            </div>
            <div role="img" aria-label="Exemplo da lista de alunos, com o dia do último treino de cada um">
              <div aria-hidden className="rounded-3xl border bg-background p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-lg font-bold">Seus alunos</p>
                  <p className="text-sm text-muted-foreground">Exemplo</p>
                </div>
                <ul className="mt-2 divide-y">
                  {sampleStudents.map((s) => (
                    <li key={s.name} className="flex items-center gap-3 py-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted font-display font-bold">
                        {s.initial}
                      </span>
                      <span>
                        <span className="block font-display font-bold">{s.name}</span>
                        <span className={`block text-sm ${s.active ? 'text-success' : 'text-muted-foreground'}`}>{s.status}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {showPaidPlans && <Plans />}
        </div>
      </section>

      <section className="container max-w-3xl py-12 sm:py-20">
        <h2 className={heading}>Antes de começar</h2>
        <div className="mt-8 divide-y border-y">
          {questions.map(({ q, a, link }) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-lg font-bold [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-2xl text-accent transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-5 text-muted-foreground">
                {a}
                {link && (
                  <a href={link.href} className="mt-3 block font-bold text-accent hover:underline">
                    {link.label}
                  </a>
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-accent pt-12 text-accent-foreground">
        <div className="container flex flex-col items-center gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="sm:pb-14">
            <h2 className={heading}>Sua região começa com você.</h2>
            <Button size="lg" className={`mt-6 w-full sm:w-auto ${bandButton}`} asChild>
              <Link href={signup.aluno}>Quero treinar</Link>
            </Button>
          </div>
          {/* Fundo escuro: o boneco é laranja e sumiria na faixa. */}
          <span className="flex h-52 w-52 shrink-0 items-end justify-center rounded-t-full bg-background">
            <StillMascot pose="bandeira" className="w-40" />
          </span>
        </div>
      </section>

      <footer className="py-8">
        <div className="container flex flex-col items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row">
          <span>
            © {new Date().getFullYear()} TreinaPro.
            {legalReady() && (
              <span className="block">
                {COMPANY.nome}, {COMPANY.documento}. {COMPANY.endereco}. {COMPANY.email}
              </span>
            )}
          </span>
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

function Plans() {
  return (
    <div id="precos" className="mt-16">
      <h3 className="font-display text-2xl font-extrabold sm:text-3xl">Planos para personal</h3>
      <p className="mt-2 text-muted-foreground">Comece com {freeStudents} de graça. Quem treina não paga.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {PLAN_TIERS.map((plan) => (
          <Card key={plan.id} className="bg-background">
            <CardContent className="flex h-full flex-col p-6 pt-6">
              <h4 className="font-display text-xl font-semibold">{plan.name}</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                {plan.studentLimit ? `Até ${plural(plan.studentLimit, 'aluno ativo', 'alunos ativos')}` : 'Alunos ilimitados'}
              </p>
              <p className="mt-4 font-display text-3xl font-bold">
                {plan.price === 0 ? 'R$ 0' : formatCurrencyBRL(plan.price)}
                {plan.price > 0 && <span className="text-base font-normal text-muted-foreground">/mês</span>}
              </p>
              <ul className="mt-6 flex-1 space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-success" /> {f}
                  </li>
                ))}
              </ul>
              <Button variant={plan.id === 'free' ? 'outline' : 'accent'} className="mt-6 w-full" asChild>
                <Link href={signup.personal}>{plan.id === 'free' ? 'Começar grátis' : `Começar com o ${plan.name}`}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
