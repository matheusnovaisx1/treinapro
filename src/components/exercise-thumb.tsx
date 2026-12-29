import { DemoFrame } from '@/components/exercise-demo';
import { MuscleFigure } from '@/components/muscle-figure';
import { demoFor, stillPhase } from '@/lib/exercise-demos';
import { cn, youtubeThumbnail } from '@/lib/utils';

/** Miniatura do exercício: a capa do vídeo, a pose da demonstração ou o músculo trabalhado. */
export function ExerciseThumb({
  name,
  category,
  videoUrl,
  className,
}: {
  name?: string | null;
  category?: string | null;
  videoUrl?: string | null;
  className?: string;
}) {
  const thumb = youtubeThumbnail(videoUrl);
  const demo = demoFor(name);
  return (
    <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted', className)}>
      {thumb ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : demo ? (
        <DemoFrame demo={demo} t={stillPhase(demo)} className="w-full" />
      ) : (
        <MuscleFigure category={category} />
      )}
    </span>
  );
}
