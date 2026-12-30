'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { photoUrl } from '@/lib/photo';
import { plural } from '@/lib/utils';

type Reported = { photo: string; display_name: string; reports: number; hidden: boolean };

/** Fotos denunciadas no rank, para a dona do app manter ou apagar. */
export function PhotoReports({ photos }: { photos: Reported[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function review(photo: string, action: 'keep' | 'remove') {
    setBusy(true);
    const res = await fetch('/api/photo/review', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ photo, action }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast.error('Não deu certo. Tente de novo.');
      return;
    }
    toast.success(action === 'keep' ? 'Foto mantida' : 'Foto apagada');
    router.refresh();
  }

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-bold">Fotos denunciadas</h2>
      <ul className="space-y-3">
        {photos.map((p) => (
          <li key={p.photo} className="flex items-center gap-4 rounded-lg border bg-card p-4">
            <Avatar className="h-24 w-24 rounded-lg">
              <AvatarImage src={photoUrl(p.photo)} alt={`Foto de ${p.display_name}`} />
              <AvatarFallback className="rounded-lg bg-muted" />
            </Avatar>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="truncate font-bold">{p.display_name}</p>
                <p className="text-sm text-muted-foreground">
                  {plural(p.reports, 'denúncia')} · {p.hidden ? 'escondida do rank' : 'ainda aparece no rank'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="h-11" disabled={busy} onClick={() => review(p.photo, 'keep')}>
                  Manter
                </Button>
                <Button variant="destructive" className="h-11" disabled={busy} onClick={() => review(p.photo, 'remove')}>
                  Apagar foto
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
