import { toast } from 'sonner';

/** Abre o menu de compartilhar do aparelho ou, sem ele, copia o texto com o link. */
export async function shareLink(text: string, path = '') {
  const url = window.location.origin + path;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast.success('Convite copiado. Agora é só colar na conversa.');
    }
  } catch (err) {
    if ((err as Error).name !== 'AbortError') toast.error('Não foi possível compartilhar. Tente de novo.');
  }
}
