'use client';

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import type { WeeklyStat } from '@/lib/weekly-stats';

const AXIS = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' };

// Treinos por semana. A semana atual fica acesa e as anteriores, apagadas.
export function OverviewPerformanceChart({ data }: { data: WeeklyStat[] }) {
  if (!data.some((d) => d.trainings > 0)) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Os treinos dos seus alunos aparecem aqui.</p>;
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 0, left: 0, bottom: 0 }} barCategoryGap="18%">
          <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <Tooltip
            cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
            content={({ active, payload }) => {
              const week = active ? (payload?.[0]?.payload as WeeklyStat | undefined) : undefined;
              if (!week) return null;
              return (
                <div className="rounded-xl border bg-background px-3 py-2 text-sm shadow-lg">
                  <p className="font-bold">Semana de {week.week}</p>
                  <p>Treinos: {week.trainings}</p>
                  {week.avgPse !== null && <p>Esforço médio: {week.avgPse.toLocaleString('pt-BR')} de 10</p>}
                </div>
              );
            }}
          />
          <Bar dataKey="trainings" radius={[8, 8, 8, 8]} maxBarSize={44}>
            {data.map((d, i) => (
              <Cell key={d.week} fill={i === data.length - 1 ? 'hsl(var(--accent))' : 'hsl(var(--muted-foreground) / 0.4)'} />
            ))}
            <LabelList
              dataKey="trainings"
              position="top"
              formatter={(v: number) => v || ''}
              style={{ fontSize: 12, fontWeight: 700, fill: 'hsl(var(--foreground))' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
