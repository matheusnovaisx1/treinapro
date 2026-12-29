'use client';

import { useEffect } from 'react';
import { FRIEND_COOKIE } from '@/lib/rank';

/** Guarda o convite para ele sobreviver ao cadastro, ao e-mail de confirmação e ao login. */
export function RememberFriendCode({ code, cookie = FRIEND_COOKIE }: { code: string; cookie?: string }) {
  useEffect(() => {
    document.cookie = `${cookie}=${code}; path=/; max-age=${30 * 24 * 60 * 60}; samesite=lax`;
  }, [code, cookie]);
  return null;
}
