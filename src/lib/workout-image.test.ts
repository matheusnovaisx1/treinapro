import { describe, expect, it } from 'vitest';
import { storyPhotoProblem } from './workout-image';

describe('storyPhotoProblem', () => {
  it('aceita uma foto de até 20 MB', () => {
    expect(storyPhotoProblem({ type: 'image/jpeg', size: 20 * 1024 * 1024 })).toBeNull();
  });

  it('recusa o que não é foto e foto grande demais', () => {
    expect(storyPhotoProblem({ type: 'video/mp4', size: 1000 })).toMatch(/foto/);
    expect(storyPhotoProblem({ type: 'image/jpeg', size: 20 * 1024 * 1024 + 1 })).toMatch(/20 MB/);
  });
});
