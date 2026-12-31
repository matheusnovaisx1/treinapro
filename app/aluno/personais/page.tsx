import { PageHeader } from '@/components/nav/page-header';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { MyRequests } from '@/components/contacts/my-requests';
import { RegionFilter } from '@/components/contacts/region-filter';
import { RequestDialog } from '@/components/contacts/request-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { servesLabel } from '@/lib/contacts';
import { DF_REGIONS } from '@/lib/df-regions';
import { createClient } from '@/lib/supabase/server';
import { initials, plural } from '@/lib/utils';

export const metadata: Metadata = { title: 'Encontrar personal | TreinaPro' };

export default async function PersonaisPage(props: { searchParams: Promise<{ regiao?: string; busca?: string }> }) {
  const { regiao, busca } = await props.searchParams;
  const query = typeof busca === 'string' ? busca.trim().slice(0, 60) : '';
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('full_name, personal_id').eq('id', user!.id).single();
  if (profile?.personal_id) redirect('/aluno/dashboard');

  const asked = Number(regiao);
  const regionId = asked && DF_REGIONS[asked] ? asked : null;

  const [{ data: personals, error }, { data: requests }] = await Promise.all([
    supabase.rpc('personal_search_rated', { p_query: query, p_region_id: regionId ?? undefined }),
    supabase.rpc('contact_requests_mine'),
  ]);
  const requested = new Set(requests?.map((r) => r.personal_id));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Encontrar personal"
        text="Escolha quem combina com você. Preço e horário vocês acertam na conversa."
      />

      {!!requests?.length && <MyRequests requests={requests} />}

      <RegionFilter key={JSON.stringify([regionId, query])} value={regionId} query={query} />

      {error ? (
        <EmptyState emoji="🔌" title="A busca não abriu" description="Tente de novo daqui a pouco." />
      ) : !personals?.length ? (
        <EmptyState
          illustration={<DumbbellMascot />}
          title={query ? "Nenhum personal encontrado" : regionId ? `Ainda não há personal em ${DF_REGIONS[regionId]}` : 'Os personais estão chegando'}
          description="A busca mostra profissionais que ativaram o perfil no TreinaPro."
        >
          {(regionId || query) && <Link href="/aluno/personais?regiao=todas" className="underline">Ver todos os personais</Link>}
        </EmptyState>
      ) : (
        <>
          {!query && personals[0].rating != null && (
            <h2 className="font-display text-xl font-bold">Mais bem avaliados</h2>
          )}
          <ul className="space-y-3">
            {personals.map((p) => (
              <li key={p.id}>
                <Card>
                  <CardContent className="space-y-4 p-4 sm:p-5">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={p.avatar_url ?? undefined} alt="" />
                        <AvatarFallback className="text-lg">{initials(p.display_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <h2 className="break-words font-display text-lg font-bold leading-tight">{p.display_name}</h2>
                        <p className="flex flex-wrap items-center gap-x-1 text-sm">
                          {p.rating != null && (
                            <>
                              <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
                              <strong>{Number(p.rating).toFixed(1).replace('.', ',')}/5</strong>
                              <span aria-hidden>·</span>
                            </>
                          )}
                          <span className="text-muted-foreground">{plural(p.reviews, 'avaliação', 'avaliações')}</span>
                        </p>
                        <p className="text-sm">{servesLabel(p.region_ids, p.online, regionId)}</p>
                        <p className="text-sm text-muted-foreground">CREF {p.cref}</p>
                      </div>
                    </div>
                    {p.about && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{p.about}</p>}
                    {requested.has(p.id) ? (
                      <p className="text-sm font-bold">Você já pediu contato. Veja em &quot;Seus pedidos&quot;.</p>
                    ) : (
                      <RequestDialog
                        personal={{ id: p.id, name: p.display_name }}
                        regionId={regionId}
                        suggestedName={(profile?.full_name ?? '').slice(0, 60)}
                      />
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            O CREF é informado pelo próprio personal. O TreinaPro não verifica o registro.
          </p>
        </>
      )}
    </div>
  );
}
