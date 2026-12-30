'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { cn, daysSince, initials, normalizeText, plural } from '@/lib/utils';

type StudentRow = {
  id: string;
  status: string;
  created_at: string;
  lastWorkoutAt: string | null;
  profile: { full_name: string | null; email: string; avatar_url: string | null } | null;
};

const INACTIVITY_THRESHOLD_DAYS = 4;

export function StudentsList({ students }: { students: StudentRow[] }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchesQuery =
        !query ||
        normalizeText(s.profile?.full_name ?? '').includes(normalizeText(query)) ||
        s.profile?.email?.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [students, query, statusFilter]);

  if (!students.length) {
    return (
      <EmptyState
        emoji="👋"
        title="Nenhum aluno por enquanto"
        description='Toque em "Convidar" e mande o link pelo WhatsApp. Quem criar a conta aparece aqui.'
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar aluno" aria-label="Buscar aluno" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-12 w-28 shrink-0" aria-label="Quais alunos mostrar">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="active">Ativos</SelectItem>
            <SelectItem value="inactive">Inativos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ul className="overflow-hidden rounded-3xl bg-card">
        {!filtered.length && <li className="p-6 text-center text-sm text-muted-foreground">Nenhum aluno encontrado.</li>}
        {filtered.map((s) => {
          const days = daysSince(s.lastWorkoutAt);
          const active = s.status === 'active';
          const away = active && days !== null && days >= INACTIVITY_THRESHOLD_DAYS;
          return (
            <li key={s.id} className="group">
              <Link href={`/personal/alunos/${s.id}`} className="flex items-center gap-3.5 pl-4 hover:bg-foreground/5 active:bg-foreground/5">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={s.profile?.avatar_url ?? undefined} alt="" className="object-cover" />
                  <AvatarFallback className="text-sm">{initials(s.profile?.full_name)}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b py-3.5 pr-4 group-last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{s.profile?.full_name ?? 'Aluno'}</span>
                    <span className={cn('block text-sm', away ? 'font-bold text-destructive' : 'text-muted-foreground')}>
                      {!active
                        ? 'Inativo'
                        : days === null
                          ? 'Ainda não treinou'
                          : away
                            ? `Sem treinar há ${days} dias`
                            : days === 0
                              ? 'Treinou hoje'
                              : `Último treino há ${plural(days, 'dia')}`}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/60" aria-hidden />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
