'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';

const VERSION = process.env.NEXT_PUBLIC_APP_VERSION;
const TRIED = 'tp_versao_tentada';

/**
 * O app da tela inicial fica dias aberto em segundo plano, com a versão antiga na tela.
 * Ao voltar para ele, confere se saiu outra. Se a pessoa ainda não tocou em nada nesta
 * tela, atualiza sozinho; se tocou, só avisa, para não apagar o que ela estava fazendo.
 */
export function AppUpdate() {
  const pathname = usePathname();
  const touched = useRef(false);

  useEffect(() => {
    touched.current = false;
  }, [pathname]);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    let checking = false;
    // Rolar a tela termina em pointercancel e não conta como toque.
    const touch = () => (touched.current = true);
    const check = async () => {
      if (checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const res = await fetch('/api/versao', { cache: 'no-store' });
        const latest = res.ok ? (await res.text()).trim() : '';
        // Resposta longa não é uma versão: pode ser a página de login de um Wi-Fi público.
        if (!latest || latest.length > 100 || latest === VERSION) return;
        // Uma tentativa por versão, para nunca ficar recarregando sem parar.
        if (!touched.current && sessionStorage.getItem(TRIED) !== latest) {
          sessionStorage.setItem(TRIED, latest);
          window.location.reload();
          return;
        }
        toast('Tem versão nova do TreinaPro', {
          id: 'versao-nova',
          duration: Infinity,
          action: { label: 'Atualizar', onClick: () => window.location.reload() },
        });
      } catch {
        // Sem internet: confere na próxima vez que o app for aberto.
      } finally {
        checking = false;
      }
    };
    const events = ['pointerup', 'keydown', 'input'] as const;
    events.forEach((e) => document.addEventListener(e, touch, true));
    document.addEventListener('visibilitychange', check);
    return () => {
      events.forEach((e) => document.removeEventListener(e, touch, true));
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return null;
}
