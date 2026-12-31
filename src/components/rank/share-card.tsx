'use client';

import { useEffect, useState } from 'react';
import { Download, Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { drawRankCard, type RankCard } from '@/lib/rank-card';

/** Botão que abre a imagem pronta para os Stories. `code` é o convite de amigo de quem compartilha. */
export function ShareCardDialog({ card, code, children }: { card: RankCard; code?: string | null; children: React.ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Seu card para os Stories</DialogTitle>
          <DialogDescription>Copie o link e cole na figurinha Link do Instagram para os amigos entrarem.</DialogDescription>
        </DialogHeader>
        <CardPreview card={card} path={code ? `/amigo/${code}` : '/'} />
      </DialogContent>
    </Dialog>
  );
}

// Só existe com a janela aberta. A imagem fica pronta antes do toque em Compartilhar,
// porque o Safari recusa o menu se houver espera entre o toque e a chamada.
function CardPreview({ card, path }: { card: RankCard; path: string }) {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | undefined;
    let closed = false;
    drawRankCard(card, window.location.host)
      .then((blob) => {
        if (closed) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], 'card-treinapro.png', { type: 'image/png' }), url });
      })
      .catch(() => !closed && setFailed(true));
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- o card não muda com a janela aberta
  }, []);

  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] });

  async function share() {
    try {
      // Só o arquivo: com texto ou link junto, o iPhone pode esconder o Instagram do menu.
      await navigator.share({ files: [image!.file] });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') toast.error('Não abriu o menu. Segure o dedo na imagem para salvar.');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + path);
      toast.success('Link copiado. Cole na figurinha Link.');
    } catch {
      toast.error('Não foi possível copiar o link. Tente de novo.');
    }
  }

  if (failed) return <p className="py-10 text-center text-sm">Não foi possível montar a imagem. Feche e tente de novo.</p>;

  return (
    <div className="space-y-3">
      <div className="mx-auto aspect-[9/16] h-[min(52dvh,30rem)] overflow-hidden rounded-2xl bg-muted" aria-busy={!image}>
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada no aparelho */}
        {image && <img src={image.url} alt={`Card: ${card.name}, ${card.hero} ${card.caption}`} className="h-full w-full" />}
      </div>
      <Button size="lg" variant="outline" className="w-full" onClick={copyLink}>
        <Link2 /> Copiar meu link
      </Button>
      {image && !canShare ? (
        <Button size="lg" variant="accent" className="w-full" asChild>
          <a href={image.url} download={image.file.name}>
            <Download /> Baixar imagem
          </a>
        </Button>
      ) : (
        <Button size="lg" variant="accent" className="w-full" disabled={!image} onClick={share}>
          <Share2 /> Compartilhar
        </Button>
      )}
    </div>
  );
}
