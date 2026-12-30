'use client';

import { Share2 } from 'lucide-react';
import { shareLink } from '@/components/rank/share-link';
import { Button } from '@/components/ui/button';

export function InviteMyPersonal() {
  return (
    <Button
      variant="secondary"
      className="h-11"
      onClick={() => shareLink('Você é personal? No TreinaPro você aparece para quem procura treino na sua região:', '/cadastro')}
    >
      <Share2 /> Chamar um personal
    </Button>
  );
}
