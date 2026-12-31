'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { normalizePixKey, PIX_CITY_MAX, PIX_KEY_TYPES, PIX_NAME_MAX, pixText, type PixKeyType } from '@/lib/pix';
import type { FeePix } from '@/lib/fees';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/** Cadastrar ou trocar a chave Pix onde os alunos pagam. */
export function PixDialog({ pix, suggestedName, children }: { pix: FeePix | null; suggestedName: string; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<PixKeyType>(pix?.type ?? 'telefone');
  const [key, setKey] = useState(pix?.key ?? '');
  const [name, setName] = useState(pix?.name ?? pixText(suggestedName, PIX_NAME_MAX));
  const [city, setCity] = useState(pix?.city ?? 'Brasilia');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const kind = PIX_KEY_TYPES.find((k) => k.type === type)!;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = normalizePixKey(type, key);
    if (!clean) return setError(`Confira a chave: ela não é válida como ${kind.label}.`);
    const [cleanName, cleanCity] = [pixText(name, PIX_NAME_MAX), pixText(city, PIX_CITY_MAX)];
    if (!cleanName || !cleanCity) return setError('Preencha o nome e a cidade.');
    setSaving(true);
    const { error: failed } = await createClient().rpc('fee_save_pix', { p_type: type, p_key: clean, p_name: cleanName, p_city: cleanCity });
    setSaving(false);
    if (failed) return void toast.error('Não foi possível salvar. Tente de novo.');
    toast.success('Pix salvo. Seus alunos já pagam nele.');
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Seu Pix</DialogTitle>
          <DialogDescription>O dinheiro cai direto na sua conta. O TreinaPro não recebe nem cobra taxa.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div role="radiogroup" aria-label="Tipo de chave" className="flex flex-wrap gap-2">
            {PIX_KEY_TYPES.map((k) => (
              <button
                key={k.type}
                type="button"
                role="radio"
                aria-checked={type === k.type}
                onClick={() => {
                  setType(k.type);
                  setError('');
                }}
                className={cn(
                  'h-10 rounded-full border-2 px-4 text-sm font-bold transition-colors',
                  type === k.type ? 'border-accent bg-accent/10 text-accent' : 'border-input'
                )}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pix-key">Chave</Label>
            <Input
              id="pix-key"
              required
              className="h-11"
              autoComplete="off"
              autoCapitalize="none"
              inputMode={kind.inputMode}
              placeholder={kind.placeholder}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setError('');
              }}
            />
            <p className="text-xs text-muted-foreground">
              Os alunos com mensalidade veem esta chave.
              {(type === 'cpf' || type === 'telefone') && ' Se preferir não mostrar a sua, use uma chave aleatória.'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pix-name">Titular da conta</Label>
              <Input id="pix-name" required maxLength={60} className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pix-city">Cidade</Label>
              <Input id="pix-city" required maxLength={40} className="h-11" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={saving}>
            Salvar Pix
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
