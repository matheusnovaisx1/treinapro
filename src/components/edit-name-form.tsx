'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';

/** Nome e e-mail da conta, com o nome editável. */
export function EditNameForm({ userId, name, email }: { userId: string; name: string; email?: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const fullName = value.trim();
    if (fullName.length < 2) {
      toast.error('Escreva seu nome');
      return;
    }
    setSaving(true);
    const { error } = await createClient().from('profiles').update({ full_name: fullName }).eq('id', userId);
    setSaving(false);
    if (error) {
      toast.error('Não foi possível salvar. Tente de novo.');
      return;
    }
    toast.success('Nome atualizado');
    setEditing(false);
    router.refresh();
  }

  if (!editing) {
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{name}</p>
          {email && <p className="truncate text-muted-foreground">{email}</p>}
        </div>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label="Mudar meu nome">
          <Pencil className="h-4 w-4" /> Editar
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="account-name">Nome completo</Label>
        <Input id="account-name" autoComplete="name" autoFocus maxLength={80} value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="accent" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setValue(name);
            setEditing(false);
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
