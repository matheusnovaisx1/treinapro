'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Camera, Download, ImagePlus, Loader2, Share2, ZoomIn } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { WorkoutGroupStoryShare } from '@/components/groups/group-workout-stories';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { buildWorkoutImageBlob, storyPhotoProblem, type WorkoutStoryTheme } from '@/lib/workout-image';

const themes: { id: WorkoutStoryTheme; label: string; color: string }[] = [
  { id: 'treinapro', label: 'TreinaPro', color: '#fb8b3c' },
  { id: 'energia', label: 'Energia', color: '#b5f35b' },
  { id: 'oceano', label: 'Oceano', color: '#55d9ee' },
];

export function WorkoutStoryEditor({
  dayLabel,
  exerciseCount,
  exerciseNames,
  pse,
  durationSeconds,
  streak,
  records,
  initialPhoto = null,
  onBack,
}: {
  dayLabel: string;
  exerciseCount: number;
  exerciseNames: string[];
  pse: number | null;
  durationSeconds?: number;
  streak: number;
  records: { name: string; weight: number }[];
  /** Foto já tirada antes de abrir o editor. */
  initialPhoto?: File | null;
  onBack: () => void;
}) {
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(initialPhoto);
  const [theme, setTheme] = useState<WorkoutStoryTheme>('treinapro');
  const [zoom, setZoom] = useState(1);
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [generating, setGenerating] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    setGenerating(true);
    setFailed(false);
    setImage(null);

    buildWorkoutImageBlob({
      dayLabel,
      exerciseCount,
      exerciseNames,
      pse,
      durationSeconds,
      streak,
      records,
      photo,
      photoZoom: zoom,
      theme,
    })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ blob, url: objectUrl });
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setGenerating(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [dayLabel, exerciseCount, exerciseNames, pse, durationSeconds, streak, records, photo, zoom, theme]);

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const problem = storyPhotoProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setPhoto(file);
    setZoom(1);
  }

  async function share() {
    if (!image || typeof navigator === 'undefined' || !navigator.share) {
      toast.info('Salve a imagem e abra o Instagram para publicar.');
      return;
    }
    const file = new File([image.blob], 'story-treinapro.png', { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) {
      toast.info('Salve a imagem e abra o Instagram para publicar.');
      return;
    }
    setSharing(true);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        toast.error('Não foi possível abrir o compartilhamento. Salve a imagem para continuar.');
      }
    } finally {
      setSharing(false);
    }
  }

  useEffect(() => {
    if (!image || typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      setCanShare(false);
      return;
    }
    try {
      const file = new File([image.blob], 'story-treinapro.png', { type: 'image/png' });
      setCanShare(navigator.canShare({ files: [file] }));
    } catch {
      setCanShare(false);
    }
  }, [image]);

  return (
    <div className="space-y-4">
      <DialogHeader className="relative pl-10 pr-8">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar para a conclusão do treino"
          className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full hover:bg-foreground/5"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <DialogTitle>Personalizar story</DialogTitle>
        <DialogDescription>
          Tire ou escolha uma foto; o tempo e os exercícios são preenchidos automaticamente.
        </DialogDescription>
      </DialogHeader>

      <div className="relative mx-auto aspect-[9/16] h-[min(40dvh,25rem)] w-auto max-w-full overflow-hidden rounded-2xl bg-muted shadow-lg">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt="Prévia do story do TreinaPro" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {failed ? 'Não foi possível montar a imagem.' : 'Preparando a prévia…'}
          </div>
        )}
        {generating && image && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/40">
            <Loader2 className="h-8 w-8 animate-spin" aria-label="Atualizando prévia" />
          </div>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-bold">Tema</p>
        <div className="grid grid-cols-3 gap-2">
          {themes.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={theme === item.id}
              onClick={() => setTheme(item.id)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 text-xs font-bold ${theme === item.id ? 'border-accent bg-accent/10' : 'border-border'}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={choosePhoto} className="sr-only" aria-label="Tirar foto para o story" />
        <input ref={galleryInput} type="file" accept="image/*" onChange={choosePhoto} className="sr-only" aria-label="Escolher foto para o story" />
        <Button type="button" variant="outline" onClick={() => cameraInput.current?.click()}>
          <Camera className="h-4 w-4" /> {photo ? 'Tirar outra' : 'Tirar foto'}
        </Button>
        <Button type="button" variant="outline" onClick={() => galleryInput.current?.click()}>
          <ImagePlus className="h-4 w-4" /> Escolher foto
        </Button>
      </div>

      {photo && (
        <div className="space-y-1">
          <label htmlFor="story-zoom" className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <ZoomIn className="h-4 w-4" /> Enquadramento da foto
          </label>
          <input
            id="story-zoom"
            type="range"
            min="1"
            max="1.8"
            step="0.05"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-accent"
          />
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Calorias só aparecem quando o aparelho fornece uma medição. A marca TreinaPro fica no rodapé da imagem.
      </p>

      <div className={canShare ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
        {canShare && (
          <Button size="lg" variant="outline" onClick={share} disabled={!image || generating || sharing}>
            {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            Compartilhar
          </Button>
        )}
        {image ? (
          <Button size="lg" variant="accent" asChild>
            <a href={image.url} download="story-treinapro.png">
              <Download className="h-4 w-4" /> Salvar imagem
            </a>
          </Button>
        ) : (
          <Button size="lg" variant="accent" disabled>
            <Download className="h-4 w-4" /> Salvar imagem
          </Button>
        )}
      </div>
      <WorkoutGroupStoryShare image={image?.blob ?? null} disabled={!image || generating} />
      {!canShare && image && <p className="text-center text-xs text-muted-foreground">Salve a imagem e abra o Instagram para publicar.</p>}
    </div>
  );
}
