import { describe, expect, it } from 'vitest';
import { dayLabels, exerciseNames, loadRecords } from './workout-history';

const workouts = [{ id: 'w', days: [{ key: 'A', label: 'Peito', exercises: [{ exercise_id: 'e1', name: 'Supino' }, { name: 'Sem id' }] }] }, { id: 'vazio', days: null }];

describe('histórico de treinos', () => {
  it('acha os nomes dos exercícios e dos dias', () => {
    expect([...exerciseNames(workouts)]).toEqual([['e1', 'Supino']]);
    expect(dayLabels(workouts).get('w:A')).toBe('Peito');
  });

  it('guarda o maior peso, com vírgula ou ponto, e ignora campo vazio', () => {
    const logs = [{ loads: { e1: { weight: '42,5' }, e2: { weight: '' } } }, { loads: { e1: { weight: '40' }, e3: { weight: '50' } } }, { loads: null }];
    expect(loadRecords(logs, exerciseNames(workouts))).toEqual([
      { id: 'e3', name: 'Exercício', weight: 50 },
      { id: 'e1', name: 'Supino', weight: 42.5 },
    ]);
  });
});
