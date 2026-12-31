import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AnamneseForm } from '@/components/aluno/anamnese-form';
import { HealthConsentCard } from '@/components/legal/health-consent-card';
import { hasConsent } from '@/lib/consents';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate } from '@/lib/utils';

export default async function AlunoAnamnesePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).single();

  const { data: anamneses } = student
    ? await supabase.from('anamneses').select('*').eq('student_id', student.id).order('sent_at', { ascending: false })
    : { data: [] as any[] };

  const healthConsent = await hasConsent(supabase, user!.id, 'dados_saude');

  const pending = anamneses?.find((a) => a.status === 'pending');
  const completed = anamneses?.filter((a) => a.status === 'completed') ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sua saúde"
        back={{ href: '/aluno/personal', label: 'Meu personal' }}
        text="Suas informações de saúde ajudam seu personal a montar treinos seguros."
      />

      {pending && !healthConsent ? (
        <HealthConsentCard />
      ) : pending ? (
        <AnamneseForm anamneseId={pending.id} questions={pending.questions ?? []} />
      ) : (
        <EmptyState
          emoji="📋"
          title={completed.length ? 'Tudo respondido' : 'Nenhuma pergunta por enquanto'}
          description="Quando seu personal mandar perguntas sobre sua saúde, você responde aqui."
        />
      )}

      {!!completed.length && (
        <div className="space-y-3">
          <h2 className="px-1 font-display text-lg font-bold">Já respondidas</h2>
          {completed.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-sm">Respondida em {formatDate(a.completed_at)}</span>
                <Badge variant="success">Concluída</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
