import { Capacitor, registerPlugin } from '@capacitor/core';

export type WorkoutActivityExercise = {
  name: string;
  totalSets: number;
  restSeconds: number;
  restsAfterSet: boolean;
};

export type WorkoutActivitySnapshot = {
  sessionID: string;
  workoutName: string;
  startedAt: number;
  currentIndex: number;
  completedSets: number[];
  restEndsAt: number | null;
  updatedAt: number;
  exercises: WorkoutActivityExercise[];
};

export type WorkoutActivityState = {
  active: boolean;
  startedAt?: number;
  currentIndex?: number;
  completedSets?: number[];
  restEndsAt?: number | null;
  updatedAt?: number;
};

type WorkoutActivityPlugin = {
  sync(snapshot: WorkoutActivitySnapshot): Promise<WorkoutActivityState>;
  getState(options: { sessionID: string }): Promise<WorkoutActivityState>;
  end(options: { sessionID: string }): Promise<void>;
};

const nativeActivity = registerPlugin<WorkoutActivityPlugin>('WorkoutLiveActivity');

function isSupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
}

export async function syncWorkoutActivity(snapshot: WorkoutActivitySnapshot): Promise<WorkoutActivityState | null> {
  if (!isSupported()) return null;
  try {
    return await nativeActivity.sync(snapshot);
  } catch {
    return null;
  }
}

export async function getWorkoutActivityState(sessionID: string): Promise<WorkoutActivityState | null> {
  if (!isSupported()) return null;
  try {
    return await nativeActivity.getState({ sessionID });
  } catch {
    return null;
  }
}

export async function endWorkoutActivity(sessionID: string): Promise<void> {
  if (!isSupported()) return;
  await nativeActivity.end({ sessionID }).catch(() => undefined);
}
