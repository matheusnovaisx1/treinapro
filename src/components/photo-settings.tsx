'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { centerSquare, PHOTO_SIZE } from '@/lib/photo';
import { createClient } from '@/lib/supabase/client';

export type PhotoState = {
  url: string | null;
  /** Foto enviada pelo app. A que veio do login com Google não vai para o rank. */
  uploaded: boolean;
  name: string;
  /** Se a foto aparece no rank; nulo para quem não está nele. */
  shown: boolean | null;
  /** Escondida do rank por denúncias, até a revisão. */
  hidden?: boolean;
  /** Exibe a preferência de visibilidade no rank. */
  showRankToggle?: boolean;
};

/** Colocar, trocar ou tirar a foto da conta, e escolher se ela aparece no rank. */
export function PhotoSettings({ url, uploaded, name, shown, hidden, showRankToggle = true }: PhotoState) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function send(file: File) {
    setBusy(true);
    try {
      const res = await fetch('/api/photo', { method: 'POST', body: await squareJpeg(file) });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Foto salva');
      router.refresh();
    } catch {
      toast.error('Não foi possível usar esta foto. Tente outra.');
    }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    const res = await fetch('/api/photo', { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast.error('Não foi possível tirar a foto. Tente de novo.');
      return;
    }
    toast.success('Foto apagada');
    router.refresh();
  }

  async function toggle(on: boolean) {
    setBusy(true);
    const { error } = await createClient().rpc('rank_set_photo', { p_on: on });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível mudar. Tente de novo.');
      return;
    }
    toast.success(on ? 'Sua foto aparece no rank' : 'Sua foto não aparece mais no rank');
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16">
          <AvatarImage src={url ?? undefined} alt="Sua foto" className="object-cover" />
          <AvatarFallback className="bg-muted text-xl text-foreground">{name.charAt(0).toUpperCase() || '?'}</AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" className="h-11" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="animate-spin" /> : <Camera />} {url ? 'Trocar foto' : 'Colocar foto'}
          </Button>
          {url && (
            <Button type="button" variant="ghost" className="h-11" disabled={busy} onClick={remove}>
              Tirar
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Escolher foto"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // deixa escolher a mesma foto de novo
            if (file) send(file);
          }}
        />
      </div>
      {showRankToggle && uploaded && shown !== null && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-2xl bg-muted p-4">
          <span>
            <span className="block text-sm font-bold">Mostrar minha foto no rank</span>
            <span className="block text-xs text-muted-foreground">Todos que usam o app poderão ver.</span>
          </span>
          <Switch checked={shown} onCheckedChange={toggle} disabled={busy} aria-label="Mostrar minha foto no rank" />
        </label>
      )}
      {showRankToggle && hidden && (
        <p className="rounded-2xl bg-muted p-3 text-sm">
          Sua foto recebeu denúncias e está fora do rank até ser conferida. Se preferir, troque por outra.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Se você tem personal, ele e quem está nos mesmos desafios que você veem sua foto.
        {showRankToggle && shown !== null && ' No rank, ela só aparece se você ligar.'}
      </p>
    </div>
  );
}

/** Preferência de visibilidade separada do editor da foto, exibida em Configurações. */
export function RankPhotoVisibility({ uploaded, shown, hidden = false }: { uploaded: boolean; shown: boolean | null; hidden?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle(on: boolean) {
    setBusy(true);
    const { error } = await createClient().rpc('rank_set_photo', { p_on: on });
    setBusy(false);
    if (error) {
      toast.error('Não foi possível mudar. Tente de novo.');
      return;
    }
    toast.success(on ? 'Sua foto aparece no rank' : 'Sua foto não aparece mais no rank');
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {uploaded && shown !== null ? (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-2xl bg-muted p-4">
          <span>
            <span className="block text-sm font-bold">Mostrar minha foto no rank</span>
            <span className="block text-xs text-muted-foreground">Todos que usam o app poderão ver.</span>
          </span>
          <Switch checked={shown} onCheckedChange={toggle} disabled={busy} aria-label="Mostrar minha foto no rank" />
        </label>
      ) : (
        <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
          {uploaded ? 'Entre no rank para escolher se sua foto aparece.' : 'Adicione uma foto ao perfil e entre no rank para controlar sua visibilidade.'}
        </p>
      )}
      {hidden && (
        <p className="rounded-2xl bg-muted p-3 text-sm">
          Sua foto recebeu denúncias e está fora do rank até ser conferida. Se preferir, troque por outra.
        </p>
      )}
    </div>
  );
}

/** Corta no centro e reduz. Redesenhar também tira os dados escondidos da foto, como o local. */
async function squareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const { x, y, side } = centerSquare(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(side, PHOTO_SIZE);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // PNG transparente ficaria preto
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, x, y, side, side, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.85)
  );
}
