'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Check, Sparkles, UserSearch } from 'lucide-react';
import { callAi } from '@/lib/ai/errors';
import { DAYS, FOCUS, GOALS, LEVELS, MINUTES, PLACES, type Answers } from '@/lib/ai/plan';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LoadingAnimation } from '@/components/ui/loading-animation';

type Option = { value: string | number; label: string };
const options = (o: Record<string, string>): Option[] => Object.entries(o).map(([value, label]) => ({ value, label }));

const QUESTIONS: { key: keyof Answers; title: string; options: Option[]; inline?: boolean }[] = [
  { key: 'goal', title: 'O que você quer?', options: options(GOALS) },
  { key: 'level', title: 'Você já treina?', options: options(LEVELS) },
  { key: 'place', title: 'Onde vai treinar?', options: options(PLACES) },
  { key: 'days', title: 'Quantos dias por semana?', options: DAYS.map((d) => ({ value: d, label: String(d) })), inline: true },
  { key: 'minutes', title: 'Quantos minutos por treino?', options: MINUTES.map((m) => ({ value: m, label: String(m) })), inline: true },
  { key: 'focus', title: 'Quer dar mais atenção a algo?', options: options(FOCUS) },
];

const CAUTIONS = ['Tenho dor, lesão ou cirurgia recente', 'Sinto dor no peito, tontura ou falta de ar', 'Estou grávida ou tive bebê há pouco tempo', 'Tenho doença ou tomo remédio que pede cuidado', 'Tenho menos de 18 anos'];

export function AiPlanForm({ initial = {} }: { initial?: Partial<Answers> }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Partial<Answers>>({ focus: 'equilibrado', ...initial });
  // Fica só no aparelho: não é enviado nem guardado.
  const [caution, setCaution] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const missing = QUESTIONS.filter((q) => answers[q.key] === undefined).length + (caution === null ? 1 : 0);

  async function create() {
    setWorking(true);
    const error = await callAi({ acao: 'criar', respostas: answers, apto: caution === false });
    if (error) {
      setWorking(false);
      toast.error(error);
    }
    router.refresh();
  }

  if (working) {
    return (
      <div>
        <LoadingAnimation label="Montando seu treino" />
        <p className="text-center font-display text-lg font-bold">Montando seu treino</p>
        <p className="text-center text-sm text-muted-foreground">Pode levar cerca de um minuto. Se sair, ele fica guardado aqui.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {QUESTIONS.map((q) => (
        <fieldset key={q.key}>
          <legend className="mb-2 px-1 font-display text-lg font-bold">{q.title}</legend>
          <div className={cn('grid gap-2', q.inline ? 'auto-cols-fr grid-flow-col' : 'sm:grid-cols-2')}>
            {q.options.map((o) => (
              <Choice key={o.value} name={q.key} label={o.label} inline={q.inline} checked={answers[q.key] === o.value} onSelect={() => setAnswers((a) => ({ ...a, [q.key]: o.value }))} />
            ))}
          </div>
        </fieldset>
      ))}

      <fieldset>
        <legend className="mb-2 px-1 font-display text-lg font-bold">Alguma destas vale para você?</legend>
        <ul className="mb-3 list-disc space-y-1 rounded-3xl bg-card p-5 pl-9 text-sm text-muted-foreground">
          {CAUTIONS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <Choice name="caution" label="Nenhuma" inline checked={caution === false} onSelect={() => setCaution(false)} />
          <Choice name="caution" label="Sim, alguma" inline checked={caution === true} onSelect={() => setCaution(true)} />
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">Esta resposta não é guardada.</p>
      </fieldset>

      {caution ? (
        <Card>
          <CardContent className="space-y-4 p-5 pt-5" role="status">
            <div>
              <h2 className="font-display text-lg font-bold">Aqui é melhor ter alguém com você</h2>
              <p className="mt-1 text-muted-foreground">
                Fale com um médico antes de começar. Depois, um personal pode montar um treino que respeita o seu caso.
              </p>
            </div>
            <Button variant="accent" className="w-full" asChild>
              <Link href="/aluno/personais">
                <UserSearch className="h-4 w-4" /> Ver personais
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Button variant="accent" size="lg" className="w-full" disabled={missing > 0} onClick={create}>
          <Sparkles className="h-5 w-5" /> {missing ? (missing === 1 ? 'Falta 1 resposta' : `Faltam ${missing} respostas`) : 'Montar meu treino'}
        </Button>
      )}
    </div>
  );
}

function Choice({ name, label, checked, inline, onSelect }: { name: string; label: string; checked: boolean; inline?: boolean; onSelect: () => void }) {
  return (
    <label
      className={cn(
        'tp-tap flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 font-bold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        inline && 'justify-center px-2 text-center',
        checked ? 'bg-accent text-accent-foreground' : 'bg-card hover:bg-secondary',
      )}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onSelect} />
      <span className={cn(!inline && 'flex-1')}>{label}</span>
      {!inline && checked && <Check className="h-5 w-5 shrink-0" aria-hidden />}
    </label>
  );
}
