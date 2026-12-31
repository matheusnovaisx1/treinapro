'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProfileButton } from './profile-dialog';
import { RankAvatar } from './rank-avatar';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/lib/supabase/database.types';

type Results = Database['public']['Functions']['rank_friend_search']['Returns'];

export function FriendSearch() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (busy || query.trim().length < 2) return;
    setBusy('search');
    setResults(null);
    try {
      const { data, error } = await createClient().rpc('rank_friend_search', { p_query: query.trim() });
      if (error) throw error;
      setResults(data);
    } catch {
      toast.error('Não foi possível buscar amigos. Tente novamente.');
    } finally {
      setBusy(null);
    }
  }

  async function add(code: string) {
    setBusy(code);
    try {
      const { data, error } = await createClient().rpc('rank_friend_add', { p_profile_code: code });
      if (error?.message.includes('TOO_MANY_FRIENDS')) {
        toast.error('Um de vocês já chegou ao limite de 200 amigos.');
        return;
      }
      if (error || !data) throw error;
      setResults(rows => rows?.map(row => row.profile_code === code ? { ...row, status: data } : row) ?? null);
      toast.success(data === 'amigos' ? 'Amizade confirmada!' : 'Pedido enviado. Aguarde a confirmação.');
      router.refresh();
    } catch {
      toast.error('Não foi possível adicionar. Busque a pessoa novamente.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-2" aria-label="Buscar amigos">
      <form onSubmit={search} className="space-y-2">
        <label htmlFor="friend-search" className="text-sm font-bold">Buscar amigos</label>
        <div className="flex gap-2">
          <Input id="friend-search" type="search" placeholder="Apelido no rank" className="h-11 min-w-0"
            value={query} maxLength={24} disabled={!!busy}
            onChange={e => { setQuery(e.target.value); setResults(null); }} />
          <Button type="submit" className="h-11" disabled={!!busy || query.trim().length < 2}>
            <Search /> {busy === 'search' ? 'Buscando…' : 'Buscar'}
          </Button>
        </div>
      </form>
      <p role="status" className="text-xs text-muted-foreground">
        {!results ? 'Digite pelo menos 2 caracteres do apelido.'
          : !results.length ? 'Ninguém encontrado. Confira o apelido usado no rank.'
          : results.length === 20 ? 'Mostrando 20 resultados. Digite mais letras para refinar a busca.'
          : 'Toque no apelido para conferir o perfil.'}
      </p>
      {!!results?.length && (
        <ul className="divide-y divide-border">
          {results.map(row => (
            <li key={row.profile_code} className="flex items-center gap-2 py-1">
              <ProfileButton code={row.profile_code} name={row.display_name}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                <RankAvatar name={row.display_name} photo={row.photo} className="h-8 w-8 bg-muted text-sm" />
                <span className="truncate font-bold">{row.display_name}</span>
              </ProfileButton>
              {row.status === 'amigos' || row.status === 'enviado' ? (
                <span className="text-xs text-muted-foreground">{row.status === 'amigos' ? 'Amigos' : 'Pedido enviado'}</span>
              ) : (
                <Button size="sm" variant="accent" className="h-11" disabled={!!busy} onClick={() => add(row.profile_code)}>
                  {busy === row.profile_code ? 'Aguarde…' : row.status === 'recebido'
                    ? <><Check /> Aceitar</> : <><UserPlus /> Adicionar</>}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
