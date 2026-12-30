import { describe, expect, it } from 'vitest';
import { cheerNotice, cheerSummary, cheerText, friendWorkoutText, trainedWhen, type Cheer } from './cheers';

const NOW = new Date('2026-12-31T01:00:00Z'); // quarta, 30/12, 22h em Brasília

const cheer = (over: Partial<Cheer> = {}): Cheer => ({
  id: 'a',
  display_name: 'Bia',
  photo: null,
  day: '2026-12-30',
  kind: 'fogo',
  seen: false,
  ...over,
});

describe('torcida entre amigos', () => {
  it('diz o dia do treino no horário de Brasília', () => {
    expect(trainedWhen('2026-12-30', NOW)).toBe('hoje');
    expect(trainedWhen('2026-12-29', NOW)).toBe('ontem');
    expect(trainedWhen('2026-12-28', NOW)).toBe('na segunda');
    expect(trainedWhen('2026-12-27', NOW)).toBe('no domingo');
    expect(trainedWhen('2026-12-26', NOW)).toBe('no sábado');
    expect(friendWorkoutText({ day: '2026-12-29', minutes: 45 }, NOW)).toBe('Treinou ontem · 45 min');
    expect(cheerText({ day: '2026-12-26', kind: 'palmas' }, NOW)).toBe('Mandou bem! Pelo treino de sábado');
  });

  it('avisa no Início só do que ainda não foi visto', () => {
    expect(cheerSummary([], NOW)).toBeNull();
    expect(cheerSummary([cheer({ seen: true })], NOW)).toBeNull();
    expect(cheerSummary([cheer(), cheer({ id: 'b', display_name: 'Caio', seen: true })], NOW)).toEqual({
      emoji: '🔥',
      title: 'Bia torceu por você',
      text: 'Pelo seu treino de hoje.',
    });
  });

  it('junta várias reações em um aviso só, sem contar a mesma pessoa duas vezes', () => {
    const list = [cheer(), cheer({ id: 'b', day: '2026-12-29' }), cheer({ id: 'c', display_name: 'Caio' })];
    expect(cheerSummary(list, NOW)?.title).toBe('Bia e mais 1 torceram');
    expect(cheerSummary(list.slice(0, 2), NOW)?.title).toBe('Bia torceu por você');
  });

  it('o aviso no celular leva para Amigos', () => {
    expect(cheerNotice('Bia', '2026-12-29', NOW)).toEqual({
      title: 'Bia torceu por você!',
      body: 'Pelo seu treino de ontem. Toque para ver.',
      url: '/aluno/amigos',
    });
  });
});
