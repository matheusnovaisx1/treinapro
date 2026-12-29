'use client';

import { useEffect } from 'react';
import { dayInBrasilia } from '@/lib/utils';

/**
 * Conta a entrada do dia, no máximo uma vez por dia neste aparelho. Com `userId`, a
 * conta entrou no app; com `page`, alguém sem login abriu a página. Ver /api/uso.
 */
export function UsagePing({ userId, page }: { userId?: string; page?: 'inicio' | 'cadastro' }) {
  useEffect(() => {
    const key = `tp_uso_${userId ?? page}`;
    let sending = false;
    const ping = async () => {
      const today = dayInBrasilia(new Date());
      if (sending || document.visibilityState !== 'visible') return;
      sending = true;
      try {
        if (localStorage.getItem(key) === today) return;
        const res = await fetch('/api/uso', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ page }),
          keepalive: true,
        });
        if (res.ok) localStorage.setItem(key, today);
      } catch {
        // Contar o uso nunca pode atrapalhar quem está usando o app.
      } finally {
        sending = false;
      }
    };
    ping();
    // O app da tela inicial fica aberto por dias: conta de novo ao voltar para ele.
    document.addEventListener('visibilitychange', ping);
    return () => document.removeEventListener('visibilitychange', ping);
  }, [userId, page]);
  return null;
}
