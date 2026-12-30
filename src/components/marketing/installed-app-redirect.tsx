'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * No app instalado, um link interno para "/" (ou a saída depois de excluir a conta) também vai
 * para o app, e não para a página de divulgação. A abertura direta é tratada em app/layout.tsx.
 */
export function InstalledAppRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (document.documentElement.dataset.app) router.replace('/aluno/dashboard');
  }, [router]);
  return null;
}
