import { AreaTabs } from '@/components/nav/area-tabs';
import { createClient } from '@/lib/supabase/server';
import { ExerciseLibrary } from '@/components/personal/exercise-library';

export default async function ExerciciosPage() {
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
      <AreaTabs />
      <ExerciseLibrary exercises={(exercises as any) ?? []} currentUserId={user!.id} />
    </div>
  );
}
