import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const FIRST = 5;

function Rows({ records }: { records: { id: string; name: string; weight: number }[] }) {
  return (
    <ul className="divide-y">
      {records.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
          <span className="truncate">{r.name}</span>
          <span className="shrink-0 font-display font-extrabold tabular-nums">{r.weight.toLocaleString('pt-BR')} kg</span>
        </li>
      ))}
    </ul>
  );
}

/** Maiores cargas da pessoa: as cinco primeiras à vista e o resto a um toque. */
export function RecordList({ records, title }: { records: { id: string; name: string; weight: number }[]; title: string }) {
  if (!records.length) return null;
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="pb-3">
        <Rows records={records.slice(0, FIRST)} />
        {records.length > FIRST && (
          <details className="border-t">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-accent">Ver os {records.length} exercícios</summary>
            <Rows records={records.slice(FIRST)} />
          </details>
        )}
      </CardContent>
    </Card>
  );
}
