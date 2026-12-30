import { PageHeader } from '@/components/nav/page-header';
import type { Metadata } from 'next';
import { PlanCard } from '@/components/plan-card';
import { AI_PRICE, aiVisible } from '@/lib/ai/config';
import { offeredPlans, paidPlansOpen } from '@/lib/plan-offer';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Planos | TreinaPro' };

export default async function AlunoPlanosPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('personal_id').eq('id', user!.id).single();
  const solo = !profile?.personal_id;
  const paidOpen = paidPlansOpen();
  const showAi = solo && (await aiVisible(supabase, user!.id));

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <PageHeader
          title="Planos"
          back={{ href: '/aluno/mais', label: 'Perfil' }}
          text={<>{showAi ? 'Treinar é grátis. Só o treino com IA é pago.' : 'Quem treina não paga pelo app.'}{!solo && ' As aulas você combina direto com seu personal.'}</>}
        />
        <PlanCard
          name="Para treinar"
          price={0}
          current
          features={[
            solo ? 'Treinos prontos ou montados por você' : 'Treinos, avaliações e chat com seu personal',
            'Sequência de dias e conquistas',
            'Rank do DF e grupos com amigos',
          ]}
        />
        {showAi && (
          <PlanCard
            name="Treino com IA"
            price={AI_PRICE}
            soon
            features={['O primeiro treino é grátis', 'Até 4 treinos novos por mês', 'Revisão da semana, com ajuste de carga e séries']}
          />
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Você é personal?</h2>
          <p className="mt-1 text-muted-foreground">
            Estes são os planos para quem dá aula. Para usar assim, crie uma conta de personal com outro e-mail.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {offeredPlans(paidOpen).map((plan) => (
            <PlanCard key={plan.id} name={plan.name} price={plan.price} features={plan.features} soon={!paidOpen && plan.price > 0} />
          ))}
        </div>
      </section>
    </div>
  );
}
