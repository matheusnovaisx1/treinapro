'use client';

import { useState } from 'react';
import { CircleHelp, Settings2, Share2 } from 'lucide-react';
import { PhotoSettings, type PhotoState } from '@/components/photo-settings';
import { ParticipationForm } from '@/components/rank/participation-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { shareLink } from '@/components/rank/share-link';
import { MIN_WALK_MINUTES } from '@/lib/health';
import { PRIZE_ENABLED, RANK_RULES } from '@/lib/rank';

type Region = { id: number; name: string };

export function JoinDialog({ regions, suggestedName, accent }: { regions: Region[]; suggestedName: string; accent?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg" variant={accent ? 'accent' : 'default'} className="w-full sm:w-auto">
          Entrar no rank
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Entrar no rank</DialogTitle>
          <DialogDescription>É de graça. Escolha sua região e como quer aparecer.</DialogDescription>
        </DialogHeader>
        <ParticipationForm regions={regions} current={null} suggestedName={suggestedName} />
      </DialogContent>
    </Dialog>
  );
}

export function EditDialog({
  regions,
  current,
  photo,
}: {
  regions: Region[];
  current: { region_id: number; display_name: string };
  photo: PhotoState;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/10 hover:bg-black/20"
        aria-label="Editar foto, apelido, região ou sair do rank"
      >
        <Settings2 className="h-5 w-5" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Seus dados no rank</DialogTitle>
          <DialogDescription>Mude a foto, o apelido ou a região, ou saia do rank.</DialogDescription>
        </DialogHeader>
        <PhotoSettings {...photo} />
        <ParticipationForm regions={regions} current={current} suggestedName="" onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function RulesDialog({ manualOpen }: { manualOpen: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full" aria-label="Como pontuar">
          <CircleHelp />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Como pontuar</DialogTitle>
          <DialogDescription>{manualOpen ? 'Os treinos vêm do app Saúde do iPhone ou do registro manual.' : 'Os treinos vêm do app Saúde do iPhone.'}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            [RANK_RULES.minMinutes, 'min no dia para pontuar'],
            [RANK_RULES.dayPoints + RANK_RULES.maxMinutes, 'pontos no máximo por dia'],
            [RANK_RULES.bestDaysPerWeek, 'melhores dias por semana'],
          ].map(([n, text]) => (
            <div key={text} className="rounded-2xl bg-muted px-2 py-3">
              <p className="font-display text-2xl font-extrabold">{n}</p>
              <p className="text-xs text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>
            Cada dia com {RANK_RULES.minMinutes} minutos ou mais vale {RANK_RULES.dayPoints} pontos, mais 1 por minuto até{' '}
            {RANK_RULES.maxMinutes}.
          </li>
          <li>Só os {RANK_RULES.bestDaysPerWeek} melhores dias da semana contam. Descansar não tira você da disputa.</li>
          <li>
            Sem relógio, valem caminhadas e corridas de {MIN_WALK_MINUTES} minutos ou mais, em ritmo rápido, com o celular
            junto de você.
          </li>
          <li>Com relógio ou anel, valem também musculação, bike, natação e outros treinos com batimentos medidos.</li>
          {manualOpen ? (
            <li>
              Durante os testes, dá para registrar o treino à mão. Ele soma pontos com a marca “manual”, mas não vale medalha.
            </li>
          ) : (
            <li>Treino digitado à mão ou só com cronômetro não vale.</li>
          )}
          <li>
            No duelo da semana, vence o lado com a maior média de pontos por inscrito, de segunda a domingo. O resultado fecha na
            quarta-feira, para dar tempo de todos enviarem os treinos.
          </li>
          {!PRIZE_ENABLED && <li>Participar é de graça.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function InviteButton({ regionName }: { regionName: string }) {
  const text = `Estou no rank do TreinaPro por ${regionName}. Vem treinar com a gente e ajudar nossa região a subir!`;
  return (
    <Button variant="secondary" className="h-11 w-full" onClick={() => shareLink(text)}>
      <Share2 /> Chamar a galera
    </Button>
  );
}
