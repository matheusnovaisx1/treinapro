import { useEffect } from 'react';

/** Mantém a tela acesa enquanto `active`. Onde o navegador não permite, nada muda. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let ended = false;

    async function request() {
      if (document.visibilityState !== 'visible') return;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (ended) void got.release();
        else lock = got;
      } catch {
        /* bateria fraca ou sem permissão: segue sem */
      }
    }

    // O sistema solta a trava quando a pessoa troca de aplicativo.
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      ended = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
