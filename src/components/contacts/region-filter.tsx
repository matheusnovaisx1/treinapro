'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Label } from '@/components/ui/label';
import { REGIONS_BY_NAME } from '@/lib/contacts';

export function RegionFilter({ value }: { value: number | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-1.5" aria-busy={pending}>
      <Label htmlFor="personal-region">Onde você quer treinar</Label>
      <select
        id="personal-region"
        value={value ?? ''}
        disabled={pending}
        onChange={(e) => startTransition(() => router.replace(`/aluno/personais?regiao=${e.target.value || 'todas'}`, { scroll: false }))}
        className="h-12 w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold disabled:opacity-60"
      >
        <option value="">Todo o DF e online</option>
        {REGIONS_BY_NAME.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </div>
  );
}
