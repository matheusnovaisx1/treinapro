import Link from 'next/link';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { REGIONS_BY_NAME } from '@/lib/contacts';

export function RegionFilter({ value, query }: { value: number | null; query: string }) {
  return (
    <form action="/aluno/personais" method="get" className="space-y-3 rounded-3xl bg-card p-4">
      <Label htmlFor="personal-search">Nome ou CREF do personal (opcional)</Label>
      <Input id="personal-search" name="busca" type="search" defaultValue={query} maxLength={60} placeholder="Buscar por nome ou CREF" />
      <p className="text-sm text-muted-foreground">Deixe em branco para ver primeiro os mais bem avaliados.</p>
      <Label htmlFor="personal-region">Onde você quer treinar</Label>
      <select id="personal-region" name="regiao" defaultValue={value ?? 'todas'}
        className="h-12 w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold">
        <option value="todas">Todo o DF e online</option>
        {REGIONS_BY_NAME.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <div className="flex items-center gap-4">
        <Button type="submit" variant="accent" className="h-11 flex-1"><Search /> Buscar</Button>
        {(query || value) && <Link className="text-sm underline" href="/aluno/personais?regiao=todas">Limpar filtros</Link>}
      </div>
    </form>
  );
}
