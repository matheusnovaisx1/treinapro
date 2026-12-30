'use client';

import { useEffect, useState } from 'react';
import { loadSession, sessionKey } from '@/lib/workout-session';

// Troca o texto do botão quando há um treino pela metade neste aparelho.
export function StartWorkoutLabel({
  studentId,
  workoutId,
  dayKey,
  children,
}: {
  studentId: string;
  workoutId: string;
  dayKey: string;
  children: React.ReactNode;
}) {
  const [inProgress, setInProgress] = useState(false);
  useEffect(() => {
    setInProgress(!!loadSession(sessionKey(studentId, workoutId, dayKey)));
  }, [studentId, workoutId, dayKey]);
  return <>{inProgress ? 'Continuar treino' : children}</>;
}
