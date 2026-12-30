'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2, Repeat, Link2, Link2Off, Timer } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type DayExercise = {
  uid: string;
  exercise_id: string; // vazio = importado que ainda não existe na biblioteca; é criado ao salvar
  name: string;
  category?: string | null;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes: string;
  unit?: 'reps' | 'seg' | null; // 'seg' = isometria (reps são segundos)
  file_name?: string; // nome no arquivo importado, só para conferir na tela
  group?: string | null; // id do super-set (bi/tri-set) com exercícios vizinhos
};

export function SortableExerciseItem({
  item,
  onChange,
  onRemove,
  onSubstitute,
  onToggleGroup,
  canGroup = false,
  grouped = false,
}: {
  item: DayExercise;
  onChange: (uid: string, patch: Partial<DayExercise>) => void;
  onRemove: (uid: string) => void;
  onSubstitute: (uid: string) => void;
  onToggleGroup?: (uid: string) => void;
  canGroup?: boolean; // existe um exercício anterior para linkar
  grouped?: boolean; // já está agrupado com o anterior
}) {
  const isIso = item.unit === 'seg';
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.uid });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-col gap-3 rounded-md border bg-background p-3 sm:flex-row sm:flex-wrap sm:items-end"
    >
      {/* No tablet e no computador: nome e botões na primeira linha, campos na segunda. */}
      <div className="flex min-w-0 items-center gap-3 sm:flex-1 sm:basis-[calc(100%-10rem)] sm:self-center">
        <button
          type="button"
          aria-label="Arrastar para reordenar"
          className="cursor-grab text-muted-foreground touch-none"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {item.exercise_id ? (
          <div className="min-w-0 flex-1 break-words font-medium">
            {item.name}
            {item.file_name && <span className="block text-xs font-normal text-muted-foreground">No arquivo: {item.file_name}</span>}
          </div>
        ) : (
          <label className="min-w-0 flex-1 space-y-1">
            <span className="block text-xs font-semibold text-accent">Exercício novo</span>
            <Input
              className="font-medium"
              value={item.name}
              maxLength={120}
              onChange={(e) => onChange(item.uid, { name: e.target.value })}
              aria-label="Nome do exercício novo"
            />
          </label>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:order-1 sm:flex sm:items-end">
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Séries</span>
          <Input
            type="number"
            min={1}
            className="w-full px-1 text-center sm:w-16 sm:px-3"
            value={item.sets}
            onChange={(e) => onChange(item.uid, { sets: Number(e.target.value) })}
            aria-label="Séries"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {isIso ? 'Segundos' : 'Reps'}
          </span>
          <Input
            className="w-full px-1 text-center sm:w-20 sm:px-3"
            placeholder={isIso ? 'seg' : 'reps'}
            value={item.reps}
            onChange={(e) => onChange(item.uid, { reps: e.target.value })}
            aria-label={isIso ? 'Segundos de isometria' : 'Repetições'}
          />
        </label>
        {/* Alterna repetições ↔ isometria (segundos) */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Tipo</span>
          <Button
            variant={isIso ? 'accent' : 'outline'}
            className="w-full px-0 sm:w-14"
            onClick={() => onChange(item.uid, { unit: isIso ? 'reps' : 'seg' })}
            title={isIso ? 'Isometria (segundos)' : 'Repetições'}
          >
            {isIso ? <Timer className="h-3.5 w-3.5" /> : null}
            {isIso ? 'seg' : 'reps'}
          </Button>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Pausa (s)</span>
          <Input
            type="number"
            min={0}
            className="w-full px-1 text-center sm:w-20 sm:px-3"
            value={item.rest_seconds}
            onChange={(e) => onChange(item.uid, { rest_seconds: Number(e.target.value) })}
            aria-label="Pausa em segundos"
          />
        </label>
      </div>

      <Input
        className="sm:order-1 sm:w-auto sm:min-w-[12rem] sm:flex-1"
        placeholder="Observações"
        aria-label="Observações"
        value={item.notes}
        onChange={(e) => onChange(item.uid, { notes: e.target.value })}
      />

      <div className="flex items-center justify-end gap-1">
        {canGroup && onToggleGroup && (
          <Button
            size="icon"
            variant="ghost"
            onClick={() => onToggleGroup(item.uid)}
            aria-label={grouped ? 'Desagrupar do exercício anterior' : 'Agrupar com o anterior'}
            title={grouped ? 'Desagrupar do exercício anterior' : 'Agrupar com o anterior (bi/tri-set)'}
          >
            {grouped ? (
              <Link2Off className="h-4 w-4 text-accent" />
            ) : (
              <Link2 className={cn('h-4 w-4 text-muted-foreground')} />
            )}
          </Button>
        )}

        <Button
          size="icon"
          variant="ghost"
          onClick={() => onSubstitute(item.uid)}
          aria-label="Substituir por outro exercício"
          title="Substituir por outro exercício"
        >
          <Repeat className="h-4 w-4 text-muted-foreground" />
        </Button>

        <Button size="icon" variant="ghost" onClick={() => onRemove(item.uid)} aria-label="Remover exercício">
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </div>
  );
}
