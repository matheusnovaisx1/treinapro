import { MuscleFigure } from '@/components/muscle-figure';
import { cn, youtubeThumbnail } from '@/lib/utils';

/** Miniatura do exercício: a capa do vídeo ou, sem vídeo, o músculo trabalhado. */
export function ExerciseThumb({
  category,
  videoUrl,
  className,
}: {
  category?: string | null;
  videoUrl?: string | null;
  className?: string;
}) {
  const thumb = youtubeThumbnail(videoUrl);
  return (
    <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted', className)}>
      {thumb ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <MuscleFigure category={category} />
      )}
    </span>
  );
}
