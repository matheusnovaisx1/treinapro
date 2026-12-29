import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';
import { EditNameForm } from '@/components/edit-name-form';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ReminderSwitch } from '@/components/aluno/reminder-switch';
import { RevokeHealthConsent } from '@/components/aluno/revoke-health-consent';
import { OwnerNumbersLink } from '@/components/owner-numbers-link';
import { hasConsent } from '@/lib/consents';

export default async function AlunoContaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, personal_id')
    .eq('id', user!.id)
    .single();
  const healthConsent = await hasConsent(supabase, user!.id, 'dados_saude');

  const { data: push } = await supabase.from('push_prefs').select('reminders').eq('profile_id', user!.id).maybeSingle();

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="font-display text-2xl font-bold">Minha conta</h1>

      <Card>
        <CardContent className="p-5 text-sm">
          <EditNameForm userId={user!.id} name={profile?.full_name ?? ''} email={profile?.email ?? user!.email ?? ''} />
        </CardContent>
      </Card>

      <EnableNotifications explainUnsupported />
      <ReminderSwitch initial={push?.reminders ?? true} />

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

      <OwnerNumbersLink />

      <DeleteAccountCard email={profile?.email ?? user!.email ?? ''} role="aluno" />
    </div>
  );
}
