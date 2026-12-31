import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { AssessmentUploadCard } from '@/components/aluno/assessment-upload-card';
import { AssessmentComparisonCard } from '@/components/personal/assessment-comparison-card';
import { HealthConsentCard } from '@/components/legal/health-consent-card';
import { isPendingAssessment } from '@/lib/assessments';
import { hasConsent } from '@/lib/consents';
import { EmptyState } from '@/components/ui/empty-state';

export default async function AlunoAvaliacoesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: student } = await supabase.from('students').select('id').eq('profile_id', user!.id).single();

  const { data: assessments } = student
    ? await supabase.from('assessments').select('*').eq('student_id', student.id).order('created_at', { ascending: false })
    : { data: [] as any[] };

  const healthConsent = await hasConsent(supabase, user!.id, 'dados_saude');
  // Sem consentimento, só os pedidos pendentes (formulário de envio) ficam ocultos.
  const visible = healthConsent ? assessments : assessments?.filter((a) => !isPendingAssessment(a));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Minhas avaliações"
        back={{ href: '/aluno/personal', label: 'Meu personal' }}
        text="Envie fotos e medidas quando seu personal solicitar."
      />

      {!assessments?.length && (
        <EmptyState emoji="📸" title="Nenhuma avaliação ainda" description="Quando seu personal solicitar, envie suas fotos e medidas por aqui." />
      )}

      {!healthConsent && assessments?.some(isPendingAssessment) && <HealthConsentCard />}

      <AssessmentComparisonCard assessments={(assessments as any) ?? []} />

      <div className="space-y-4">
        {visible?.map((a) => (
          <AssessmentUploadCard key={a.id} assessment={a as any} userId={user!.id} />
        ))}
      </div>
    </div>
  );
}
