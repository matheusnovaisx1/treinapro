import { ChartNoAxesColumn } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { createClient } from '@/lib/supabase/server';
import { plural } from '@/lib/utils';

/** Atalho para /numeros. Só aparece para a dona do app. */
export async function OwnerNumbersLink() {
  const supabase = createClient();
  const { data: owner } = await supabase.rpc('is_app_owner');
  if (!owner) return null;
  const { data: reported } = await supabase.rpc('photo_reports_pending');
  return (
    <LinkCard
      href="/numeros"
      icon={<ChartNoAxesColumn className="h-6 w-6" />}
      title="Números do app"
      text={
        reported?.length
          ? `${plural(reported.length, 'foto denunciada', 'fotos denunciadas')} para você conferir.`
          : 'Quem entra, quem volta e onde param. Só você vê.'
      }
    />
  );
}
