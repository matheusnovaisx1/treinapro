'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Loader2, Save } from 'lucide-react';
import { nanoid } from 'nanoid';
import { notifyServer } from '@/lib/notify-client';
import { createClient } from '@/lib/supabase/client';
import { endOtherRoutines, nextDayKey } from '@/lib/workouts';
import { createMissingExercises } from '@/lib/imported-days';
import { activateSoloWorkout } from '@/lib/solo-workout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReadyMadePicker } from '@/components/personal/ready-made-picker';
import type { ReadyMade } from '@/lib/ready-made';
import { WorkoutDayEditor, type WorkoutDay } from '@/components/personal/workout-day-editor';
import type { ExerciseRow } from '@/components/personal/exercise-grid';

export function WorkoutBuilder({
  studentId,
  personalId,
  exercisesLibrary,
  initialWorkout,
  workoutId,
  solo = false,
  readyMade = [],
}: {
  studentId: string;
  personalId: string;
  exercisesLibrary: ExerciseRow[];
  initialWorkout?: {
    name: string;
    start_date: string | null;
    end_date: string | null;
    is_extra: boolean;
    days: WorkoutDay[];
  };
  // Quando presente, salva como edição (UPDATE) em vez de criar novo.
  workoutId?: string;
  // Aluno sem personal montando o próprio treino.
  solo?: boolean;
  // Treinos para começar sem montar do zero.
  readyMade?: ReadyMade[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState(initialWorkout?.name ?? '');
  const [startDate, setStartDate] = useState(initialWorkout?.start_date ?? '');
  const [endDate, setEndDate] = useState(initialWorkout?.end_date ?? '');
  const [isExtra, setIsExtra] = useState(initialWorkout?.is_extra ?? false);
  const [days, setDays] = useState<WorkoutDay[]>(
    initialWorkout?.days ?? [{ key: 'A', label: 'Treino A', exercises: [] }],
  );
  const [alsoTemplate, setAlsoTemplate] = useState(false);
  const [saving, setSaving] = useState(false);

  function addDay() {
    const nextLetter = nextDayKey(days);
    setDays((d) => [...d, { key: nextLetter, label: `Treino ${nextLetter}`, exercises: [] }]);
  }

  function updateDay(index: number, day: WorkoutDay) {
    setDays((d) => d.map((existing, i) => (i === index ? day : existing)));
  }

  function removeDay(index: number) {
    setDays((d) => d.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error('Dê um nome para a rotina de treino');
      return;
    }
    if (!days.length) {
      toast.error('Adicione ao menos um dia de treino');
      return;
    }

    const emptyDay = days.find((d) => !d.exercises.length);
    if (emptyDay) {
      toast.error(`Adicione ao menos um exercício em "${emptyDay.label || emptyDay.key}"`);
      return;
    }

    if (days.some((d) => d.exercises.some((e) => !e.name.trim()))) {
      toast.error('Há um exercício novo sem nome');
      return;
    }

    setSaving(true);
    const linked = await createMissingExercises(supabase, personalId, days);
    if (linked.error) {
      setSaving(false);
      toast.error('Não foi possível salvar os exercícios novos', { description: linked.error.message });
      return;
    }
    // Se o treino falhar adiante, tentar de novo não cria os exercícios outra vez.
    if (linked.days !== days) setDays(linked.days);

    const payload = {
      name,
      start_date: startDate || null,
      end_date: endDate || null,
      is_extra: isExtra,
      days: linked.days.map((d) => ({
        key: d.key,
        label: d.label,
        exercises: d.exercises.map(({ file_name: _, ...e }, i) => ({ ...e, order: i })),
      })),
    };

    async function save() {
      if (workoutId) return supabase.from('workouts').update(payload).eq('id', workoutId);
      if (solo) return activateSoloWorkout(supabase, { userId: personalId, studentId, name: payload.name, days: payload.days });
      const created = await supabase
        .from('workouts')
        .insert({ ...payload, personal_id: personalId, student_id: studentId, is_active: true })
        .select('id')
        .single();
      if (created.data) notifyServer('treino', [created.data.id]);
      // Rotina nova entra no lugar da anterior; treino extra soma.
      if (created.error || isExtra) return created;
      return endOtherRoutines(supabase, [studentId], [created.data.id]);
    }
    const { error } = await save();

    if (error) {
      setSaving(false);
      toast.error('Não foi possível salvar o treino', { description: error.message });
      return;
    }

    if (alsoTemplate) {
      const { error: templateError } = await supabase
        .from('workout_templates')
        .insert({ personal_id: personalId, name: payload.name.trim(), days: payload.days });
      if (templateError) toast.error('O treino foi salvo, mas o modelo não', { description: templateError.message });
    }

    toast.success(workoutId ? 'Treino atualizado com sucesso' : 'Treino criado com sucesso');
    router.push(solo ? '/aluno/dashboard' : `/personal/alunos/${studentId}`);
    router.refresh();
  }

  const empty = days.every((d) => !d.exercises.length);

  return (
    <div className="space-y-6">
      {empty && (
        <ReadyMadePicker
          options={readyMade}
          onPick={(option, chosenDays) => {
            setDays(chosenDays);
            setName((n) => n.trim() || option.name);
          }}
        />
      )}
      <Card>
        <CardHeader>
          <CardTitle>Detalhes da rotina</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Nome da rotina</Label>
            <Input
              placeholder={solo ? 'Ex: Meu treino' : 'Ex: Hipertrofia - Fase 1'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {!solo && (
            <>
              <div className="space-y-1.5">
                <Label>Data de início (opcional)</Label>
                <Input type="date" value={startDate ?? ''} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Data de fim (opcional)</Label>
                <Input type="date" value={endDate ?? ''} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                <Switch checked={isExtra} onCheckedChange={setIsExtra} id="is-extra" />
                <Label htmlFor="is-extra">Treino extra (aparece junto, sem trocar a rotina atual)</Label>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        {days.map((day, i) => (
          <WorkoutDayEditor
            key={day.key + i}
            day={day}
            exercisesLibrary={exercisesLibrary}
            onChange={(d) => updateDay(i, d)}
            onRemoveDay={() => removeDay(i)}
          />
        ))}
        <Button variant="outline" onClick={addDay}>
          <Plus className="h-4 w-4" /> Adicionar dia de treino
        </Button>
      </div>

      {!solo && !workoutId && (
        <div className="flex items-center gap-3">
          <Switch checked={alsoTemplate} onCheckedChange={setAlsoTemplate} id="also-template" />
          <Label htmlFor="also-template">Guardar também como modelo, para usar com outros alunos</Label>
        </div>
      )}

      <div className="flex justify-end">
        <Button variant="accent" size="lg" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar rotina de treino
        </Button>
      </div>
    </div>
  );
}
