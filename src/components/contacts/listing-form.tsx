'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { normalizeCref, REGIONS_BY_NAME } from '@/lib/contacts';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export type Listing = { display_name: string; cref: string; about: string | null; region_ids: number[]; main_region: number | null; online: boolean };

/** Entrar na busca ou, já dentro, mudar os dados e sair. */
export function ListingForm({ current, suggested }: { current: Listing | null; suggested: { name: string; about: string } }) {
  const router = useRouter();
  const [name, setName] = useState(current?.display_name ?? suggested.name);
  const [cref, setCref] = useState(current?.cref ?? '');
  const [about, setAbout] = useState(current?.about ?? suggested.about);
  const [regions, setRegions] = useState<number[]>(current?.region_ids ?? []);
  const [primary, setPrimary] = useState(current?.main_region ?? null);
  const mainRegion = regions.length === 1 ? regions[0] : primary && regions.includes(primary) ? primary : null;
  const [online, setOnline] = useState(current?.online ?? false);
  const [saving, setSaving] = useState(false);

  const toggle = (id: number) => setRegions((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const validCref = normalizeCref(cref);
    if (!validCref) {
      toast.error('Confira o CREF. Ele tem este formato: 012345-G/DF.');
      return;
    }
    if (!regions.length && !online) {
      toast.error('Escolha ao menos uma região ou ligue o atendimento online.');
      return;
    }
    setSaving(true);
    const { error } = await createClient().rpc('personal_listing_regions', {
      p_main: mainRegion,
      p_display_name: name,
      p_cref: validCref,
      p_about: about,
      p_region_ids: regions,
      p_online: online,
    });
    setSaving(false);
    if (error) {
      toast.error('Não foi possível salvar. Tente de novo.');
      return;
    }
    setCref(validCref);
    toast.success(current ? 'Dados atualizados.' : 'Pronto! Você já aparece na busca.');
    router.refresh();
  }

  async function leave() {
    setSaving(true);
    const { error } = await createClient().rpc('personal_listing_leave');
    setSaving(false);
    if (error) {
      toast.error('Não foi possível sair. Tente de novo.');
      return;
    }
    toast.success('Você saiu da busca. Os pedidos que já chegaram continuam aqui.');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="listing-name">Nome que aparece</Label>
        <Input id="listing-name" required minLength={2} maxLength={40} className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="listing-cref">CREF</Label>
        <Input id="listing-cref" required maxLength={24} placeholder="012345-G/DF" className="h-11" value={cref} onChange={(e) => setCref(e.target.value)} />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Onde você atende</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {REGIONS_BY_NAME.map((r) => {
            const on = regions.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(r.id)}
                className={cn(
                  'flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-bold',
                  on ? 'border-accent bg-accent text-accent-foreground' : 'bg-card hover:border-accent'
                )}
              >
                {on && <Check className="h-4 w-4" aria-hidden />}
                {r.name}
              </button>
            );
          })}
        </div>
      </fieldset>
      {regions.length > 1 && (
        <div className="space-y-2">
          <Label htmlFor="main-region">Região principal de atuação</Label>
          <select id="main-region" required value={mainRegion ?? ''} onChange={e => setPrimary(Number(e.target.value))}
            className="h-11 w-full rounded-xl border bg-card px-3">
            <option value="">Escolha sua região principal</option>
            {REGIONS_BY_NAME.filter(r => regions.includes(r.id)).map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
      )}
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-bold">Atendo online</span>
          <span className="block text-sm text-muted-foreground">Você aparece em todas as regiões, depois de quem atende no lugar.</span>
        </span>
        <Switch checked={online} onCheckedChange={setOnline} />
      </label>
      <div className="space-y-1.5">
        <Label htmlFor="listing-about">Sobre você (opcional)</Label>
        <textarea
          id="listing-about"
          maxLength={300}
          rows={3}
          placeholder="Ex.: ajudo iniciantes a pegar gosto pelo treino. Atendo de manhã."
          className="w-full rounded-[0.875rem] border border-input bg-background/40 p-3 text-base sm:text-sm"
          value={about}
          onChange={(e) => setAbout(e.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Quem treina sem personal no app vê estes dados e sua foto ou logo. Se você participar do rank, suas regiões e o atendimento online também aparecem lá. Seu telefone e seu e-mail não aparecem.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="accent" className="h-11" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {current ? 'Salvar' : 'Aparecer na busca'}
        </Button>
        {current && (
          <Button type="button" variant="ghost" className="h-11" disabled={saving} onClick={leave}>
            Sair da busca
          </Button>
        )}
      </div>
    </form>
  );
}
