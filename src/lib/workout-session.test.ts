import { describe, expect, it } from 'vitest';
import { parseSession, SESSION_MAX_AGE_MS } from './workout-session';

const now = 1_800_000_000_000;
const saved = { startAt: now - 60_000, sets: { a: 2 }, loads: { x: { weight: '20' } }, restEndsAt: now + 5_000 };

describe('parseSession', () => {
  it('recupera um treino em andamento', () => {
    expect(parseSession(JSON.stringify(saved), now)).toEqual(saved);
  });
  it('descarta treino abandonado, do futuro ou inválido', () => {
    expect(parseSession(JSON.stringify({ ...saved, startAt: now - SESSION_MAX_AGE_MS - 1 }), now)).toBeNull();
    expect(parseSession(JSON.stringify({ ...saved, startAt: now + 1 }), now)).toBeNull();
    expect(parseSession('{quebrado', now)).toBeNull();
    expect(parseSession('null', now)).toBeNull();
    expect(parseSession(null, now)).toBeNull();
  });
  it('ignora séries com valor inválido', () => {
    expect(parseSession(JSON.stringify({ ...saved, sets: { a: 1, b: 'x' } }), now)?.sets).toEqual({ a: 1 });
    expect(parseSession(JSON.stringify({ ...saved, sets: undefined }), now)?.sets).toEqual({});
  });
  it('ignora um descanso que já acabou', () => {
    expect(parseSession(JSON.stringify({ ...saved, restEndsAt: now - 1 }), now)?.restEndsAt).toBeNull();
  });
});
