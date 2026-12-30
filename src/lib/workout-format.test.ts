import { describe, it, expect } from 'vitest';
import { formatScheme, supersetLabel, groupConsecutive, formatClock, formatDurationLabel, restAfterSet, tapSet } from './workout-format';

describe('formatClock', () => {
  it('formata MM:SS e H:MM:SS', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3725)).toBe('1:02:05');
  });
});

describe('formatDurationLabel', () => {
  it('rótulo curto', () => {
    expect(formatDurationLabel(38)).toBe('38s');
    expect(formatDurationLabel(120)).toBe('2 min');
    expect(formatDurationLabel(3900)).toBe('1h05');
  });
});

describe('formatScheme', () => {
  it('formata repetições e isometria', () => {
    expect(formatScheme({ sets: 3, reps: '10-12' })).toBe('3x10-12');
    expect(formatScheme({ sets: 4, reps: '30', unit: 'seg' })).toBe('4x30s');
    expect(formatScheme({ sets: 3, reps: '12', unit: 'reps' })).toBe('3x12');
  });
});

describe('supersetLabel', () => {
  it('nomeia conforme o tamanho', () => {
    expect(supersetLabel(2)).toBe('Bi-set');
    expect(supersetLabel(3)).toBe('Tri-set');
    expect(supersetLabel(4)).toBe('Super-set');
  });
});

describe('groupConsecutive', () => {
  it('agrupa vizinhos com o mesmo group e isola os demais', () => {
    const items = [
      { uid: 'a', group: null },
      { uid: 'b', group: 'g1' },
      { uid: 'c', group: 'g1' },
      { uid: 'd', group: null },
      { uid: 'e', group: 'g2' },
    ];
    const blocks = groupConsecutive(items);
    expect(blocks.map((b) => b.map((x) => x.uid))).toEqual([['a'], ['b', 'c'], ['d'], ['e']]);
  });

  it('não junta grupos iguais mas não-consecutivos', () => {
    const items = [
      { uid: 'a', group: 'g1' },
      { uid: 'b', group: null },
      { uid: 'c', group: 'g1' },
    ];
    const blocks = groupConsecutive(items);
    expect(blocks.length).toBe(3);
  });
});

describe('tapSet', () => {
  it('marca até a série tocada e desfaz só a última', () => {
    expect(tapSet(0, 1)).toBe(1);
    expect(tapSet(1, 3)).toBe(3);
    expect(tapSet(3, 3)).toBe(2);
    expect(tapSet(3, 1)).toBe(1);
  });
});

describe('restAfterSet', () => {
  const a = { sets: 3, reps: '10', rest_seconds: 60 };
  const b = { sets: 3, reps: '10', rest_seconds: 45 };
  it('descansa depois da série', () => expect(restAfterSet(a, [a], false)).toBe(60));
  it('no bi-set só descansa no fim do bloco', () => {
    expect(restAfterSet(a, [a, b], false)).toBe(0);
    expect(restAfterSet(b, [a, b], false)).toBe(45);
  });
  it('não descansa com o treino terminado', () => expect(restAfterSet(a, [a], true)).toBe(0));
});
