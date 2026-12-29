import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { hasPremiumFeatures } from '@/lib/plans';
import { createClient } from '@/lib/supabase/server';
import { BrandSettingsForm } from '@/components/personal/brand-settings-form';

export default async function MarcaPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, phone, bio, brand_color, brand_logo_url, public_slug, is_public_page_enabled')
    .eq('id', user!.id)
    .single();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Marca e página pública</h1>
        <p className="text-sm text-muted-foreground">Personalize a experiência dos seus alunos e capte novos alunos.</p>
      </div>
      {!hasPremiumFeatures(profile?.plan) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-accent p-4 text-sm">
          <p className="min-w-0 flex-1">
            Sua marca e sua página pública aparecem para os alunos no plano Premium. Você pode deixar tudo pronto agora.
          </p>
          <Button variant="accent" size="sm" asChild>
            <Link href="/personal/configuracoes/plano">Ver planos</Link>
          </Button>
        </div>
      )}
      <BrandSettingsForm
        canPublish={hasPremiumFeatures(profile?.plan)}
        userId={user!.id}
        initial={{
          phone: profile?.phone ?? null,
          bio: profile?.bio ?? null,
          brand_color: profile?.brand_color ?? null,
          brand_logo_url: profile?.brand_logo_url ?? null,
          public_slug: profile?.public_slug ?? null,
          is_public_page_enabled: profile?.is_public_page_enabled ?? false,
        }}
      />
    </div>
  );
}
