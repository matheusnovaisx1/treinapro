'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Dumbbell, Gift, Map as MapIcon, MapPin, Medal, Trophy, Users } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const TABS = [
  { value: 'geral', label: 'Geral', icon: Trophy },
  { value: 'amigos', label: 'Amigos', icon: Users },
  { value: 'regiao', label: 'Região', icon: MapPin },
  { value: 'personais', label: 'Personais', icon: Dumbbell },
  { value: 'mapa', label: 'Mapa', icon: MapIcon },
  { value: 'medalhas', label: 'Medalhas', icon: Medal },
  { value: 'premio', label: 'Prêmio', icon: Gift },
] as const;

type TabKey = (typeof TABS)[number]['value'];

/** Abas do rank. A aba fica no endereço (?aba=) para sobreviver à troca de mês e ao recarregar. */
export function RankTabs({
  panels,
  friendRequests,
  toolbar,
}: {
  panels: Partial<Record<TabKey, React.ReactNode>>;
  friendRequests: number;
  /** Fica entre as abas e o conteúdo, e vale para todas. */
  toolbar?: React.ReactNode;
}) {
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
      <TabsList className="h-auto overflow-x-auto rounded-2xl p-1.5 sm:flex sm:w-full">
        {tabs.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="relative h-auto min-w-12 flex-1 flex-col gap-1 rounded-xl px-0.5 py-2 text-[11px] font-bold data-[state=active]:bg-accent data-[state=active]:text-accent-foreground sm:grow md:flex-row md:gap-2 md:text-sm"
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
            {value === 'amigos' && friendRequests > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">
                {friendRequests}
                <span className="sr-only"> {friendRequests === 1 ? 'pedido de amizade' : 'pedidos de amizade'}</span>
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {toolbar && <div className="mt-4">{toolbar}</div>}
      {tabs.map(({ value }) => (
        <TabsContent key={value} value={value} className="mt-4">
          {panels[value]}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function MonthSwitch({ isPast }: { isPast: boolean }) {
  const pathname = usePathname();
  const tab = useSearchParams().get('aba');
  const items = [
    { label: 'Este mês', query: {}, active: !isPast },
    { label: 'Mês passado', query: { mes: 'anterior' }, active: isPast },
  ];
  return (
    <nav className="inline-flex rounded-2xl bg-card p-1 text-sm" aria-label="Mês do rank">
      {items.map((i) => (
        <Link
          key={i.label}
          href={{ pathname, query: { ...i.query, ...(tab ? { aba: tab } : {}) } }}
          scroll={false}
          aria-current={i.active ? 'page' : undefined}
          className={cn('rounded-xl px-4 py-2 font-bold', i.active ? 'bg-foreground/10 text-foreground' : 'text-muted-foreground')}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
