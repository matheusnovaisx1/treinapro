import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPlanTier, hasPremiumFeatures } from './plans';

describe('planos', () => {
  it('tem os preços e limites combinados', () => {
    expect(getPlanTier('free')).toMatchObject({ price: 0, studentLimit: 1 });
    expect(getPlanTier('pro')).toMatchObject({ price: 39.9, studentLimit: null });
    expect(getPlanTier('premium')).toMatchObject({ price: 59.9, studentLimit: null });
  });

  it('libera marca, página pública e relatório só no Premium', () => {
    expect([undefined, 'free', 'pro', 'premium'].map((p) => hasPremiumFeatures(p as any))).toEqual([false, false, false, true]);
  });

  it('usa no banco o mesmo limite do plano grátis', () => {
    for (const file of ['supabase/schema.sql', 'supabase/migrations/050_gratis_um_aluno.sql']) {
      expect(readFileSync(file, 'utf8')).toContain(`when 'free' then ${getPlanTier('free').studentLimit}\n    else null`);
    }
  });
});
