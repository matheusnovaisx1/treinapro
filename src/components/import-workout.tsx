'use client';

import { useRef, useState } from 'react';
import { ArrowUp, ClipboardPaste, FileUp, Loader2, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { WorkoutBuilder } from '@/components/personal/workout-builder';
import type { ExerciseRow } from '@/components/personal/exercise-grid';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { DEFAULT_REST, toWorkoutDays } from '@/lib/imported-days';
import { readPdf } from '@/lib/read-pdf';
import { plural } from '@/lib/utils';
import { parseWorkout, textToLines, type ImportedDay, type ImportedWorkout } from '@/lib/workout-import';

const MAX_BYTES = 15 * 1024 * 1024;

type ReadDay = ImportedDay & { id: string };

async function readFile(file: File): Promise<ImportedWorkout | string> {
  if (file.size > MAX_BYTES) return 'o arquivo passa de 15 MB.';
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isPdf && !file.type.startsWith('text/')) return 'só dá para ler PDF ou texto. Se for foto, copie o texto dela e cole aqui.';
  try {
    const lines = isPdf ? await readPdf(file) : textToLines(await file.text());
    if (!lines.length) return 'este PDF é uma imagem, sem texto para ler. Copie o texto e cole aqui.';
    const workout = parseWorkout(lines);
    return workout.days.length ? workout : 'não encontrei exercícios com séries e repetições. Tente colar o texto.';
  } catch (error) {
    console.error('Falha ao ler o arquivo do treino:', error);
    return (error as Error)?.name === 'PasswordException' ? 'o PDF tem senha.' : 'não consegui abrir. Verifique a internet ou tente colar o texto.';
  }
}

export function ImportWorkout({
  studentId,
  personalId,
  exercisesLibrary,
  solo = false,
}: {
  studentId: string;
  personalId: string;
  exercisesLibrary: ExerciseRow[];
  solo?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [days, setDays] = useState<ReadDay[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');
  const [review, setReview] = useState<ReturnType<typeof toWorkoutDays> | null>(null);

  function add(workout: ImportedWorkout) {
    setName((current) => current || workout.name);
    setDays((current) => [...current, ...workout.days.map((d) => ({ ...d, id: nanoid(8) }))]);
    setIgnored((current) => [...current, ...workout.ignored]);
  }

  async function handleFiles(files: File[]) {
    if (!files.length) return;
    setReading(true);
    const failed: string[] = [];
    for (const file of files) {
      const result = await readFile(file);
      if (typeof result === 'string') failed.push(`${file.name}: ${result}`);
      else add(result);
    }
    setProblems(failed);
    setReading(false);
  }

  function handleText() {
    const workout = parseWorkout(textToLines(text));
    if (!workout.days.length) {
      setProblems(['Não encontrei exercícios no texto. Escreva um por linha, como "Supino reto 4x10".']);
      return;
    }
    add(workout);
    setProblems([]);
    setText('');
    setPasting(false);
  }

  function moveUp(index: number) {
    setDays((current) => {
      const next = [...current];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  }

  function startReview() {
    setReview(toWorkoutDays(days, exercisesLibrary, () => nanoid(8)));
    window.scrollTo({ top: 0 });
    document.querySelector('.tp-scroll')?.scrollTo({ top: 0 });
  }

  if (review) {
    const created = review.flatMap((d) => d.exercises).filter((e) => !e.exercise_id).length;
    const noRest = days.some((d) => d.exercises.some((e) => e.rest_seconds === null));
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-2 p-5 text-sm">
            <p className="font-display text-base font-bold">Confira antes de salvar</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {noRest && <li>Onde o arquivo não informa a pausa, coloquei {DEFAULT_REST} segundos.</li>}
              {created > 0 && (
                <li>
                  {created === 1 ? '1 exercício não estava' : `${created} exercícios não estavam`} na biblioteca e{' '}
                  {created === 1 ? 'será criado' : 'serão criados'} na sua lista com o nome do arquivo.
                </li>
              )}
              {solo && <li>Ao salvar, este vira o seu treino atual. Seu histórico continua guardado.</li>}
            </ul>
            {ignored.length > 0 && (
              <details className="text-muted-foreground">
                <summary className="cursor-pointer py-1 font-semibold">
                  {ignored.length === 1 ? '1 linha ficou de fora' : `${ignored.length} linhas ficaram de fora`}
                </summary>
                <ul className="list-disc space-y-1 break-words pl-5">
                  {ignored.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </details>
            )}
            <Button variant="outline" size="sm" onClick={() => setReview(null)}>
              Voltar aos arquivos
            </Button>
          </CardContent>
        </Card>
        <WorkoutBuilder
          solo={solo}
          studentId={studentId}
          personalId={personalId}
          exercisesLibrary={exercisesLibrary}
          initialWorkout={{ name: name || 'Treino importado', start_date: null, end_date: null, is_extra: false, days: review }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-sm text-muted-foreground">
            Escolha o PDF do treino, como o que o MFit baixa. Se cada treino veio em um arquivo, escolha todos de uma vez.
          </p>
          <input
            ref={input}
            type="file"
            multiple
            accept=".pdf,.txt,application/pdf,text/plain"
            className="hidden"
            aria-label="Arquivos do treino"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              void handleFiles(files);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant={days.length ? 'outline' : 'accent'} onClick={() => input.current?.click()} disabled={reading}>
              {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {days.length ? 'Adicionar arquivos' : 'Escolher arquivos'}
            </Button>
            <Button variant="ghost" onClick={() => setPasting((v) => !v)} aria-expanded={pasting}>
              <ClipboardPaste className="h-4 w-4" /> Colar texto
            </Button>
          </div>

          {pasting && (
            <div className="space-y-2">
              <Label htmlFor="treino-colado">Texto do treino</Label>
              <textarea
                id="treino-colado"
                className="min-h-[160px] w-full rounded-[0.875rem] border border-input bg-background/40 p-3 text-base focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring sm:text-sm"
                placeholder={'Treino A - Peito\nSupino reto 4x10\nCrucifixo 3x12'}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <Button variant="outline" onClick={handleText} disabled={!text.trim()}>
                Ler texto
              </Button>
            </div>
          )}

          {problems.length > 0 && (
            <ul role="alert" className="space-y-1 break-words rounded-xl bg-destructive/10 p-3 text-sm">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">O arquivo é lido no seu aparelho e não é enviado.</p>
        </CardContent>
      </Card>

      {days.map((day, i) => (
        <Card key={day.id}>
          <CardContent className="flex items-center gap-2 p-4">
            <div className="min-w-0 flex-1">
              <p className="break-words font-display font-bold leading-tight">{day.label}</p>
              <p className="text-sm text-muted-foreground">{plural(day.exercises.length, 'exercício')}</p>
            </div>
            {i > 0 && (
              <Button size="icon" variant="ghost" onClick={() => moveUp(i)} aria-label={`Subir ${day.label}`}>
                <ArrowUp className="h-4 w-4" />
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setDays((current) => current.filter((d) => d.id !== day.id))}
              aria-label={`Tirar ${day.label}`}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </CardContent>
        </Card>
      ))}

      {days.length > 0 && (
        <Button variant="accent" size="lg" className="w-full" onClick={startReview} disabled={reading}>
          Conferir {plural(days.length, 'treino')}
        </Button>
      )}

      {solo && (
        <p className="rounded-2xl bg-muted p-4 text-sm">
          Um treino feito para outra pessoa pode não servir para você. Se sente dor ou tem algum problema de saúde, fale com um
          médico ou profissional de educação física antes.
        </p>
      )}
    </div>
  );
}
