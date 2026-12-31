'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Who } from '@/lib/nav';

const WhoContext = createContext<Who>('aluno');

/** Diz ao menu e aos títulos das telas que tipo de conta está usando o app. */
export function WhoProvider({ who, children }: { who: Who; children: ReactNode }) {
  return <WhoContext.Provider value={who}>{children}</WhoContext.Provider>;
}

export const useWho = () => useContext(WhoContext);
