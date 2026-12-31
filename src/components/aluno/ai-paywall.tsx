import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { AI_PRICE } from '@/lib/ai/config';
import { formatCurrencyBRL } from '@/lib/utils';

/** O que vem no plano com IA, para quem ainda não tem. A venda ainda não abriu. */
export function AiPaywall({ title, text }: { title: string; text: string }) {
  return (
    <Card>
      <CardContent className="space-y-4 p-5 pt-5">
        <div>
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <p className="mt-1 text-muted-foreground">{text}</p>
        </div>
        <ul className="space-y-2 text-sm">
          {['Até 4 treinos novos por mês', 'Revisão toda semana, pelo que você anotou', 'Sugestão de carga, séries e pausa'].map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {f}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-2xl font-bold">
            {formatCurrencyBRL(AI_PRICE)}
            <span className="text-sm font-normal text-muted-foreground">/mês</span>
          </p>
          <Badge variant="outline">Em breve</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
