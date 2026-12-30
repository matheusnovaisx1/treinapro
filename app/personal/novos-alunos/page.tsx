import type { Metadata } from 'next';
import { ContactInbox } from '@/components/contacts/inbox';
import { ListingForm } from '@/components/contacts/listing-form';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { DumbbellMascot } from '@/components/ui/mascot';
import { servesLabel } from '@/lib/contacts';
import { paidPlansOpen } from '@/lib/plan-offer';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Novos alunos | TreinaPro' };

export default async function NovosAlunosPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: profile }, { data: listing, error }, { data: contacts }] = await Promise.all([
    supabase.from('profiles').select('full_name, bio, plan').eq('id', user!.id).single(),
    supabase
      .from('personal_listings')
      .select('display_name, cref, about, region_ids, online')
      .eq('profile_id', user!.id)
      .maybeSingle(),
    supabase.rpc('contact_requests_inbox'),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Novos alunos</h1>
        <p className="text-muted-foreground">Quem treina sem personal no app encontra você e pede contato.</p>
      </div>

      {error ? (
        <EmptyState emoji="🔌" title="Esta tela não abriu" description="Tente de novo daqui a pouco." />
      ) : (
        <>
          {!!contacts?.length && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-extrabold">Pedidos de contato</h2>
              <ContactInbox contacts={contacts} plan={profile?.plan ?? 'free'} paidOpen={paidPlansOpen()} />
            </section>
          )}

          {listing && !contacts?.length && (
            <EmptyState
              illustration={<DumbbellMascot />}
              title="Você está na busca"
              description="Quando alguém pedir contato, o nome e o WhatsApp aparecem aqui."
            />
          )}

          <Card>
            <CardContent className="space-y-5 p-4 sm:p-6">
              <div>
                <h2 className="font-display text-xl font-extrabold">{listing ? 'Como você aparece' : 'Apareça na busca'}</h2>
                <p className="text-sm text-muted-foreground">
                  {listing
                    ? `Atende em: ${servesLabel(listing.region_ids, listing.online)}.`
                    : 'É de graça e você sai quando quiser. Só você vê o contato de quem escolher você.'}
                </p>
              </div>
              <ListingForm
                key={listing ? 'edit' : 'new'}
                current={listing}
                suggested={{ name: (profile?.full_name ?? '').slice(0, 40), about: (profile?.bio ?? '').slice(0, 300) }}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
