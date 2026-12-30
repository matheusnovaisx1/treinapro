import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrencyBRL } from '@/lib/utils';

/** Um plano: nome, preço e o que vem nele. `children` é a ação (assinar), quando existe. */
export function PlanCard({
  name,
  price,
  features,
  current = false,
  soon = false,
  children,
}: {
  name: string;
  price: number;
  features: string[];
  current?: boolean;
  soon?: boolean;
  children?: ReactNode;
}) {
  return (
    <Card className={cn(current && 'border-2 border-accent')}>
      <CardContent className="flex h-full flex-col p-5 pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold">{name}</h3>
          {current ? <Badge variant="accent">Seu plano</Badge> : soon && <Badge variant="outline">Em breve</Badge>}
        </div>
        <p className="mt-2 font-display text-2xl font-bold">
          {price === 0 ? 'R$ 0' : formatCurrencyBRL(price)}
          {price > 0 && <span className="text-sm font-normal text-muted-foreground">/mês</span>}
        </p>
        <ul className="mt-3 flex-1 space-y-2 text-sm">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {f}
            </li>
          ))}
        </ul>
        {children}
      </CardContent>
    </Card>
  );
}
