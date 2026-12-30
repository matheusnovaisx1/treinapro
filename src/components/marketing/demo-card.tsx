'use client';

import { useEffect, useRef, useState } from 'react';
import { DemoFrame, ExerciseDemoPlayer } from '@/components/exercise-demo';
import type { ExerciseDemo } from '@/lib/exercise-demos';

/** Demonstração que só se mexe enquanto está na tela, para não gastar bateria à toa. */
export function DemoCard({ name, detail, demo }: { name: string; detail: string; demo: ExerciseDemo }) {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <li ref={ref} className="rounded-3xl border bg-card p-4">
      <div className="flex aspect-[5/4] items-center">
        {visible ? <ExerciseDemoPlayer demo={demo} /> : <DemoFrame demo={demo} t={0} className="w-full" />}
      </div>
      <p className="mt-2 font-display font-bold leading-tight">{name}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </li>
  );
}
