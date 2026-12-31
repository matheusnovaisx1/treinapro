'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Sparkles } from 'lucide-react';
import { callAi } from '@/lib/ai/errors';
import { Button } from '@/components/ui/button';
import { LoadingAnimation } from '@/components/ui/loading-animation';

export function AiReviewButton() {
  const router = useRouter();
  const [working, setWorking] = useState(false);

  async function review() {
    setWorking(true);
    const error = await callAi({ acao: 'revisar' });
    if (error) {
      setWorking(false);
      toast.error(error);
    }
    router.refresh();
  }

  if (working) return <LoadingAnimation label="Olhando seus treinos" />;
  return (
    <Button variant="accent" size="lg" className="w-full" onClick={review}>
      <Sparkles className="h-5 w-5" /> Revisar minha semana
    </Button>
  );
}
