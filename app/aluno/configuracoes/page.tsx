import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EndLinkCard } from '@/components/end-link-card';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';
import { RankPhotoVisibility } from '@/components/photo-settings';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ReminderSwitch } from '@/components/aluno/reminder-switch';
import { RevokeHealthConsent } from '@/components/aluno/revoke-health-consent';
import { HealthConnect } from '@/components/rank/health-sync';
import { AppSettings } from '@/components/nav/app-settings';
import { LegalLinks } from '@/components/legal/legal-links';
import { OwnerNumbersLink } from '@/components/owner-numbers-link';
import { LinkCard } from '@/components/link-card';
import { hasConsent } from '@/lib/consents';
import { Camera, HeartPulse } from 'lucide-react';

export default async function AlunoConfiguracoesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: student }, { data: rank }, { data: push }, { data: photoHidden }] = await Promise.all([
    supabase.from('profiles').select('full_name, email, personal_id, photo_name').eq('id', user!.id).single(),
    supabase.from('students').select('id').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('rank_participants').select('show_photo, health_consent_at').eq('profile_id', user!.id).maybeSingle(),
    supabase.from('push_prefs').select('reminders').eq('profile_id', user!.id).maybeSingle(),
    supabase.rpc('photo_hidden_mine'),
  ]);
  const [{ data: personal }, healthConsent] = await Promise.all([
    profile?.personal_id
      ? supabase.from('profiles').select('full_name').eq('id', profile.personal_id).single()
      : Promise.resolve({ data: null }),
    hasConsent(supabase, user!.id, 'dados_saude'),
  ]);

  const { count: assessments } =
    student && !profile?.personal_id
      ? await supabase.from('assessments').select('id', { count: 'exact', head: true }).eq('student_id', student.id)
      : { count: 0 };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <PageHeader title="Configurações" back={{ href: '/aluno/mais', label: 'Perfil' }} />

      <section className="space-y-3" aria-label="Preferências do rank">
        <h2 className="px-1 font-display text-lg font-bold">Rank</h2>
        <Card>
          <CardContent className="p-4">
            <RankPhotoVisibility uploaded={!!profile?.photo_name} shown={rank?.show_photo ?? null} hidden={!!photoHidden} />
          </CardContent>
        </Card>
      </section>

      <section id="avisos" aria-label="Avisos e lembretes" className="scroll-mt-6 space-y-3">
        <h2 className="px-1 font-display text-lg font-bold">Avisos e lembretes</h2>
        <EnableNotifications explainUnsupported />
        <ReminderSwitch initial={push?.reminders ?? true} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados de saúde</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-2 text-muted-foreground">
            {healthConsent ? (
              <>
                <p>
                  Você autorizou o uso dos seus dados de saúde, medidas e fotos. Se retirar a autorização, não poderá
                  enviar novas anamneses e avaliações. O que já foi enviado continua guardado.
                </p>
                <RevokeHealthConsent />
              </>
            ) : (
              <p>O uso de dados de saúde para avaliações e anamneses não está autorizado. Vamos pedir quando seu personal solicitar.</p>
            )}
          </div>
          <div className="space-y-2 border-t border-border pt-4">
            <p className="font-bold">Integração com o app Saúde</p>
            {rank ? (
              <HealthConnect userId={user!.id} consented={!!rank.health_consent_at} />
            ) : (
              <LinkCard
                href="/aluno/rank"
                icon={<HeartPulse className="h-5 w-5" />}
                title="Entrar no rank para conectar"
                text="Depois, você poderá sincronizar os treinos do app Saúde."
              />
            )}
          </div>
        </CardContent>
      </Card>

      {!!assessments && (
        <LinkCard
          href="/aluno/avaliacoes"
          icon={<Camera className="h-5 w-5" />}
          title="Minhas avaliações"
          text="Medidas e fotos que você já enviou."
        />
      )}

      {profile?.personal_id && student && (
        <EndLinkCard studentId={student.id} otherName={personal?.full_name ?? 'seu personal'} as="aluno" />
      )}

      <OwnerNumbersLink />

      <DeleteAccountCard email={profile?.email ?? user!.email ?? ''} role="aluno" />

      <LegalLinks className="justify-center" />

      <AppSettings sound />
    </div>
  );
}
