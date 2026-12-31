import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EditNameForm } from '@/components/edit-name-form';
import { LegalLinks } from '@/components/legal/legal-links';
import { OwnerNumbersLink } from '@/components/owner-numbers-link';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ReminderSwitch } from '@/components/aluno/reminder-switch';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';

export default async function ConfiguracoesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('full_name, email').eq('id', user!.id).single();
  const { data: push } = await supabase.from('push_prefs').select('reminders').eq('profile_id', user!.id).maybeSingle();

  return (
    <div className="mx-auto max-w-md space-y-6">
      <PageHeader title="Minha conta" back={{ href: '/personal/mais', label: 'Perfil' }} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Perfil</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <EditNameForm userId={user!.id} name={profile?.full_name ?? ''} email={profile?.email ?? ''} />
        </CardContent>
      </Card>

      <section id="avisos" aria-label="Avisos" className="scroll-mt-6 space-y-3">
        <EnableNotifications explainUnsupported audience="personal" />
        <ReminderSwitch
          initial={push?.reminders ?? true}
          title="Avisar quando um aluno treinar"
          text="Um aviso a cada treino concluído. Mensagens e alunos novos sempre avisam."
        />
      </section>

      <OwnerNumbersLink />

      <DeleteAccountCard email={profile?.email ?? ''} />

      <LegalLinks className="justify-center" />
    </div>
  );
}
