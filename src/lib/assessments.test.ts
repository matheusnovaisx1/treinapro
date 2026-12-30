import { describe, expect, it } from 'vitest';
import { isPendingAssessment, measureNumber, safeFileName } from './assessments';

describe('avaliações', () => {
  it('deixa de ser pendente quando chega uma medida ou uma foto', () => {
    expect(isPendingAssessment({ requested: true, data: {}, images: [] })).toBe(true);
    expect(isPendingAssessment({ requested: true, data: { peso: '62 kg' }, images: [] })).toBe(false);
    expect(isPendingAssessment({ requested: true, data: {}, images: ['a.jpg'] })).toBe(false);
  });
  it('lê o número da medida', () => {
    expect(measureNumber('62.5 kg')).toBe(62.5);
    expect(measureNumber('18,2%')).toBe(18.2);
    expect(measureNumber(undefined)).toBeNull();
  });
  it('tira do nome da foto o que o Storage recusa', () => {
    expect(safeFileName('Foto à tarde (1).jpg')).toBe('Foto-a-tarde-1-.jpg');
  });
});
