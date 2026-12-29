'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Gift, Map as MapIcon, MapPin, Medal, Trophy } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const TABS = [
  { value: 'geral', label: 'Geral', icon: Trophy },
  { value: 'regiao', label: 'Região', icon: MapPin },
  { value: 'mapa', label: 'Mapa', icon: MapIcon },
  { value: 'medalhas', label: 'Medalhas', icon: Medal },
  { value: 'premio', label: 'Prêmio', icon: Gift },
] as const;

type TabKey = (typeof TABS)[number]['value'];

/** Abas do rank. A aba fica no endereço (?aba=) para sobreviver à troca de mês e ao recarregar. */
export function RankTabs({ panels }: { panels: Partial<Record<TabKey, React.ReactNode>> }) {
  const params = useSearchParams();
  const tabs = TABS.filter((t) => panels[t.value]);
  const current = tabs.find((t) => t.value === params.get('aba'))?.value ?? 'geral';

  function select(value: string) {
    const next = new URLSearchParams(params.toString());
    next.set('aba', value);
    window.history.replaceState(null, '', `?${next}`);
  }

  return (
    <Tabs value={current} onValueChange={select}>
      {/* As classes sm: desfazem o tamanho automático que ui/tabs usa em telas largas. */}
      <TabsList className="h-auto rounded-lg p-1.5 sm:flex sm:w-full">
        {tabs.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="h-auto min-w-0 flex-1 flex-col gap-1 rounded-md px-0.5 py-2 text-[11px] font-bold data-[state=active]:bg-accent data-[state=active]:text-accent-foreground sm:grow sm:flex-row sm:gap-2 sm:text-sm"
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ value }) => (
        <TabsContent key={value} value={value} className="mt-4">
          {panels[value]}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function MonthSwitch({ isPast }: { isPast: boolean }) {
  const tab = useSearchParams().get('aba');
  const items = [
    { label: 'Este mês', query: {}, active: !isPast },
    { label: 'Mês passado', query: { mes: 'anterior' }, active: isPast },
  ];
  return (
    <nav className="inline-flex rounded-full bg-muted p-1 text-sm" aria-label="Mês do rank">
      {items.map((i) => (
        <Link
          key={i.label}
          href={{ pathname: '/aluno/rank', query: { ...i.query, ...(tab ? { aba: tab } : {}) } }}
          scroll={false}
          aria-current={i.active ? 'page' : undefined}
          className={cn('rounded-full px-4 py-2 font-bold', i.active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground')}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
