import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EndLinkCard } from '@/components/end-link-card';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';
import { PhotoSettings } from '@/components/photo-settings';
import { EditNameForm } from '@/components/edit-name-form';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ReminderSwitch } from '@/components/aluno/reminder-switch';
import { RevokeHealthConsent } from '@/components/aluno/revoke-health-consent';
import { Camera, Medal } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { OwnerNumbersLink } from '@/components/owner-numbers-link';
import { hasConsent } from '@/lib/consents';

export default async function AlunoContaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, personal_id, avatar_url, photo_name')
    .eq('id', user!.id)
    .single();
  const [{ data: personal }, { data: student }, { data: rank }, { data: photoHidden }] = await Promise.all([
    profile?.personal_id
      ? supabase.from('profiles').select('full_name').eq('id', profile.personal_id).single()
      : { data: null },
    supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('rank_participants').select('show_photo').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('photo_hidden_mine'),
  ]);
  // Sem personal, o menu não mostra as avaliações; quem já teve um ainda chega nelas por aqui.
  const { count: assessments } =
    student && !profile?.personal_id
      ? await supabase.from('assessments').select('id', { count: 'exact', head: true }).eq('student_id', student.id)
      : { count: 0 };
  const healthConsent = await hasConsent(supabase, user!.id, 'dados_saude');

  const { data: push } = await supabase.from('push_prefs').select('reminders').eq('profile_id', user!.id).maybeSingle();

  return (
    <div className="mx-auto max-w-md space-y-6">
      <PageHeader title="Minha conta" back={{ href: '/aluno/mais', label: 'Perfil' }} />

      <Card>
        <CardContent className="space-y-5 p-5 text-sm">
          <PhotoSettings
            url={profile?.avatar_url ?? null}
            uploaded={!!profile?.photo_name}
            name={profile?.full_name ?? ''}
            shown={rank?.show_photo ?? null}
            hidden={!!photoHidden}
          />
          <EditNameForm userId={user!.id} name={profile?.full_name ?? ''} email={profile?.email ?? user!.email ?? ''} />
        </CardContent>
      </Card>

      <LinkCard
        href="/aluno/conta/medalhas"
        icon={<Medal />}
        title="Minhas medalhas"
        text="Veja suas conquistas, colocações e o progresso do mês."
        tone="gold"
      />

      <section id="avisos" aria-label="Avisos" className="scroll-mt-6 space-y-3">
        <EnableNotifications explainUnsupported />
        <ReminderSwitch initial={push?.reminders ?? true} />
      </section>

      {!!assessments && (
        <LinkCard
          href="/aluno/avaliacoes"
          icon={<Camera className="h-5 w-5" />}
          title="Minhas avaliações"
          text="Medidas e fotos que você já enviou."
        />
      )}

      {(healthConsent || profile?.personal_id) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados de saúde</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            {healthConsent ? (
              <>
                <p>
                  Você autorizou o uso dos seus dados de saúde, medidas e fotos. Se retirar a autorização, não poderá
                  enviar novas anamneses e avaliações. O que já foi enviado continua guardado.
                </p>
                <RevokeHealthConsent />
              </>
            ) : (
              <p>O uso não está autorizado. Vamos pedir quando seu personal solicitar uma anamnese ou avaliação.</p>
            )}
            <p>O app Saúde do iPhone é ligado e desligado na tela do rank.</p>
          </CardContent>
        </Card>
      )}

      {profile?.personal_id && student && (
        <EndLinkCard studentId={student.id} otherName={personal?.full_name ?? 'seu personal'} as="aluno" />
      )}

      <OwnerNumbersLink />

      <DeleteAccountCard email={profile?.email ?? user!.email ?? ''} role="aluno" />
    </div>
  );
}
