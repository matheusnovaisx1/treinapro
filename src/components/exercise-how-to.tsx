'use client';

import { Play, Search } from 'lucide-react';
import { ExerciseDemoPlayer } from '@/components/exercise-demo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { demoFor } from '@/lib/exercise-demos';
import { cn, exerciseHelpUrl } from '@/lib/utils';

/**
 * "Como fazer": abre a demonstração com as dicas. Exercício sem demonstração leva
 * direto ao vídeo cadastrado ou a uma busca, como antes.
 */
export function ExerciseHowTo({ name, videoUrl, className }: { name: string; videoUrl?: string | null; className?: string }) {
  const demo = demoFor(name);
  const look = cn('inline-flex items-center gap-1 py-1 text-xs font-semibold text-accent hover:underline', className);
  const label = (
    <>
      <Play className="h-3 w-3" /> Como fazer
    </>
  );
  const url = exerciseHelpUrl(name, videoUrl);

  if (!demo) {
    return (
      <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className={look}>
        {label}
      </a>
    );
  }

  return (
    // No treino, tocar no cartão marca o exercício como feito: os toques daqui não podem chegar nele.
    <span onClick={(e) => e.stopPropagation()}>
      <Dialog>
        <DialogTrigger className={look} aria-label={`Como fazer ${name}`}>
          {label}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="leading-tight">{name}</DialogTitle>
            <DialogDescription>{demo.note ?? 'Acompanhe o movimento e as dicas'}</DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl bg-card p-3">
            <ExerciseDemoPlayer demo={demo} />
          </div>
          <ol className="space-y-2">
            {demo.cues.map((cue, i) => (
              <li key={cue} className="flex gap-3 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                  {i + 1}
                </span>
                <span className="pt-0.5">{cue}</span>
              </li>
            ))}
          </ol>
          <p className="rounded-xl bg-muted p-3 text-sm">
            <strong>Cuidado:</strong> {demo.avoid}
          </p>
          <Button variant="outline" asChild>
            <a href={url} target="_blank" rel="noreferrer">
              {videoUrl ? <Play className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              {videoUrl ? 'Ver o vídeo' : 'Buscar vídeos'}
            </a>
          </Button>
          <p className="text-xs text-muted-foreground">
            Desenho simplificado, ainda não revisado por um profissional de educação física. Se sentir dor, pare.
          </p>
        </DialogContent>
      </Dialog>
    </span>
  );
}
