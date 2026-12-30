'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { areaOf, type NavArea, type Who } from '@/lib/nav';

export function useMenuCounts(who: Who, userId: string, pathname: string, initialUnread: number) {
  const [counts, setCounts] = useState<Map<NavArea, number> | null>(null);

  useEffect(() => {
    const client = createClient();
    let active = true;
    let entering = true;
    let revision = 0;
    async function refresh() {
      if (document.visibilityState !== 'visible') return;
      const version = ++revision;
      const { data, error } = await client.rpc('menu_counts', entering ? { p_path: pathname } : {});
      if (!active || version !== revision || error) return;
      entering = false;
      const next = new Map<NavArea, number>();
      for (const { destination, amount } of data) {
        const area = areaOf(who, destination);
        if (area) next.set(area, (next.get(area) ?? 0) + amount);
      }
      setCounts(next);
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('menu-counts-changed', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('menu-counts-changed', refresh);
    };
  }, [who, userId, pathname, initialUnread]);

  useEffect(() => {
    const client = createClient();
    const channel = client.channel('menu-' + userId)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'messages', filter: 'receiver_id=eq.' + userId,
      }, () => window.dispatchEvent(new Event('menu-counts-changed')))
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [userId]);

  return (area: NavArea) => counts ? counts.get(area) ?? 0
    : area.paths.includes(who === 'personal' ? '/personal/chat' : '/aluno/chat') ? initialUnread : 0;
}
