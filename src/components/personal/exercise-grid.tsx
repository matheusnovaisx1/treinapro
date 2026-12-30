'use client';

import Image from 'next/image';
import { Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DemoFrame } from '@/components/exercise-demo';
import { ExerciseHowTo } from '@/components/exercise-how-to';
import { demoFor, stillPhase } from '@/lib/exercise-demos';
import { youtubeThumbnail } from '@/lib/utils';

export type ExerciseRow = {
  id: string;
  name: string;
  category: string | null;
  muscle_group: string | null;
  equipment: string | null;
  video_url: string | null;
  is_public: boolean;
  created_by: string | null;
};

export function ExerciseGrid({
  exercises,
  currentUserId,
  onDelete,
}: {
  exercises: ExerciseRow[];
  currentUserId?: string;
  onDelete?: (id: string) => void;
}) {
  if (!exercises.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Nenhum exercício encontrado.</p>;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {exercises.map((ex) => {
        const thumb = youtubeThumbnail(ex.video_url);
        const demo = demoFor(ex.name);
        return (
          <Card key={ex.id} className="flex overflow-hidden sm:block">
            {thumb ? (
              <div className="relative w-28 shrink-0 bg-muted sm:h-32 sm:w-full">
                <Image src={thumb} alt={ex.name} fill className="object-cover" />
              </div>
            ) : (
              demo && (
                <div className="flex w-28 shrink-0 items-center justify-center bg-muted p-2 sm:h-32 sm:w-full">
                  <DemoFrame demo={demo} t={stillPhase(demo)} className="h-20 sm:h-full" />
                </div>
              )
            )}
            <CardContent className="min-w-0 flex-1 space-y-1.5 p-4">
              <p className="font-medium leading-tight">{ex.name}</p>
              <div className="flex flex-wrap gap-1">
                {!ex.is_public && <Badge>Próprio</Badge>}
                {ex.category && <Badge variant="secondary">{ex.category}</Badge>}
                {ex.equipment && <Badge variant="outline">{ex.equipment}</Badge>}
              </div>
              {(demo || ex.video_url) && <ExerciseHowTo name={ex.name} videoUrl={ex.video_url} />}
              {ex.created_by === currentUserId && (
                <Button size="sm" variant="ghost" onClick={() => onDelete?.(ex.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" /> Excluir
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
