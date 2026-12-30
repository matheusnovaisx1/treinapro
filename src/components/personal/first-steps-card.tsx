import type { ReactNode } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type FirstStep = { title: string; text: string; done: boolean; href?: string; action?: string; button?: ReactNode };

// Guia do personal novo: some quando o primeiro aluno conclui o primeiro treino.
export function FirstStepsCard({ steps }: { steps: FirstStep[] }) {
  const current = steps.findIndex((s) => !s.done);
  if (current === -1) return null;

  return (
    <Card className="rounded-3xl">
      <CardHeader>
        <CardTitle>Comece por aqui</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  step.done
                    ? 'bg-success text-success-foreground'
                    : i === current
                      ? 'bg-accent text-accent-foreground'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {step.done ? <Check className="h-4 w-4" aria-label="Feito" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className={cn('font-display font-bold', i !== current && 'text-muted-foreground')}>{step.title}</p>
                  {i === current && <p className="text-sm text-muted-foreground">{step.text}</p>}
                </div>
                {i === current && (step.button || step.href) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {step.button}
                    {step.href && (
                      <Button variant={step.button ? 'secondary' : 'accent'} asChild>
                        <Link href={step.href}>{step.action}</Link>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
