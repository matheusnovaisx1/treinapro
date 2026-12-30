import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { InviteMyPersonal } from '@/components/contacts/invite-my-personal';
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
import { initials } from '@/lib/utils';

export const metadata: Metadata = { title: 'Encontrar personal | TreinaPro' };

export default async function PersonaisPage(props: { searchParams: Promise<{ regiao?: string }> }) {
  const { regiao } = await props.searchParams;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: profile }, { data: rankMe }] = await Promise.all([
    supabase.from('profiles').select('full_name, personal_id').eq('id', user!.id).single(),
    supabase.from('rank_participants').select('region_id').eq('profile_id', user!.id).maybeSingle(),
  ]);
  if (profile?.personal_id) redirect('/aluno/dashboard');

  // Sem escolha na tela, começa pela região que a pessoa já usa no rank.
  const asked = regiao === undefined ? rankMe?.region_id : Number(regiao);
  const regionId = asked && DF_REGIONS[asked] ? asked : null;

  const [{ data: personals, error }, { data: requests }] = await Promise.all([
    supabase.rpc('personal_directory', regionId ? { p_region_id: regionId } : {}),
    supabase.rpc('contact_requests_mine'),
  ]);
  const requested = new Set(requests?.map((r) => r.personal_id));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Encontrar personal</h1>
        <p className="text-muted-foreground">Escolha quem combina com você. Preço e horário vocês acertam na conversa.</p>
      </div>

      {!!requests?.length && <MyRequests requests={requests} />}

      <RegionFilter value={regionId} />

      {error ? (
        <EmptyState emoji="🔌" title="A busca não abriu" description="Tente de novo daqui a pouco." />
      ) : !personals?.length ? (
        <EmptyState
          illustration={<DumbbellMascot />}
          title={regionId ? `Ainda não há personal em ${DF_REGIONS[regionId]}` : 'Os personais estão chegando'}
          description="Conhece algum? Chame para o app."
        >
          <InviteMyPersonal />
        </EmptyState>
      ) : (
        <>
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
            O CREF é o registro profissional, informado pelo próprio personal. O app não confere. Antes de fechar, você pode{' '}
            <a href="https://www.confef.org.br" target="_blank" rel="noreferrer" className="font-bold underline underline-offset-4">
              consultar no site do conselho
            </a>
            .
          </p>
        </>
      )}
    </div>
  );
}
