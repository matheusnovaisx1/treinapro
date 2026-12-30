import { PageHeader } from '@/components/nav/page-header';
import { createClient } from '@/lib/supabase/server';
import { starterOptions } from '@/lib/ready-made';
import { TemplateBuilder } from '@/components/personal/template-builder';

export default async function NovoTemplatePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: exercises } = await supabase
    .from('exercises')
    .select('id, name, category, muscle_group, equipment, video_url, is_public, created_by')
    .order('name');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo modelo de treino"
        back={{ href: '/personal/templates', label: 'Modelos' }}
        text="Monte a rotina uma vez. Depois você atribui para vários alunos de uma vez."
      />
      <TemplateBuilder personalId={user!.id} exercisesLibrary={(exercises as any) ?? []} readyMade={starterOptions(exercises ?? [])} />
    </div>
  );
}
