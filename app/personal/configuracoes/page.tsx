import { PageHeader } from '@/components/nav/page-header';
import Link from 'next/link';
import { Crown, ArrowRight, Palette } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EditNameForm } from '@/components/edit-name-form';
import { getPlanTier } from '@/lib/plans';
import { OwnerNumbersLink } from '@/components/owner-numbers-link';
import { EnableNotifications } from '@/components/aluno/enable-notifications';
import { ReminderSwitch } from '@/components/aluno/reminder-switch';
import { DeleteAccountCard } from '@/components/personal/delete-account-card';

export default async function ConfiguracoesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from('profiles').select('full_name, email, plan').eq('id', user!.id).single();
  const { data: push } = await supabase.from('push_prefs').select('reminders').eq('profile_id', user!.id).maybeSingle();
  const tier = getPlanTier(profile?.plan ?? 'free');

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

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium">Marca e página pública</span>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/personal/configuracoes/marca">
              Editar <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium">Plano {tier.name}</span>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/personal/configuracoes/plano">
              Ver planos <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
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
    </div>
  );
}
