import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {}, push() {} }) }));

import { WorkoutRunner } from './workout-runner';

it('abre a tela do treino sem quebrar', () => {
  const html = renderToString(
    createElement(WorkoutRunner, {
      workoutId: 'w1',
      studentId: 's1',
      userId: 'u1',
      dayKey: 'A',
      dayLabel: 'Treino A',
      exercises: [{ exercise_id: 'e1', name: 'Supino reto', category: 'peito', sets: 3, reps: '10', rest_seconds: 60 }] as never,
    })
  );
  expect(html).toContain('Iniciar treino');
  expect(html).toContain('Supino reto');
});
