// Guarda o treino em andamento no aparelho. Sem isso, trocar de aba, bloquear a
// tela ou recarregar apagava o cronômetro, as séries marcadas e as cargas.

export type SavedLoad = { weight?: string; reps?: string };

export type WorkoutSession = {
  startAt: number;
  /** Quantas séries de cada exercício já foram feitas. */
  sets: Record<string, number>;
  loads: Record<string, SavedLoad>;
  restEndsAt: number | null;
};

// Depois disso, consideramos que a pessoa abandonou o treino.
export const SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function sessionKey(studentId: string, workoutId: string, dayKey: string) {
  return `tp_treino_${studentId}_${workoutId}_${dayKey}`;
}

export function parseSession(raw: string | null, now: number): WorkoutSession | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (typeof s?.startAt !== 'number' || s.startAt > now || now - s.startAt > SESSION_MAX_AGE_MS) return null;
    return {
      startAt: s.startAt,
      sets:
        s.sets && typeof s.sets === 'object'
          ? Object.fromEntries(Object.entries(s.sets as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number'))
          : {},
      loads: s.loads && typeof s.loads === 'object' ? s.loads : {},
      restEndsAt: typeof s.restEndsAt === 'number' && s.restEndsAt > now ? s.restEndsAt : null,
    };
  } catch {
    return null;
  }
}

// O localStorage pode estar bloqueado ou cheio; o treino segue sem ele.
export function loadSession(key: string): WorkoutSession | null {
  try {
    return parseSession(localStorage.getItem(key), Date.now());
  } catch {
    return null;
  }
}

export function saveSession(key: string, session: WorkoutSession) {
  try {
    localStorage.setItem(key, JSON.stringify(session));
  } catch {}
}

export function clearSession(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
