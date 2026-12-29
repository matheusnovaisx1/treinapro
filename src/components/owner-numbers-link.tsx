import { ChartNoAxesColumn } from 'lucide-react';
import { LinkCard } from '@/components/link-card';
import { createClient } from '@/lib/supabase/server';

/** Atalho para /numeros. Só aparece para a dona do app. */
export async function OwnerNumbersLink() {
  const { data: owner } = await createClient().rpc('is_app_owner');
  if (!owner) return null;
  return (
    <LinkCard
      href="/numeros"
      icon={<ChartNoAxesColumn className="h-6 w-6" />}
      title="Números do app"
      text="Quem entra, quem volta e onde param. Só você vê."
    />
  );
}
