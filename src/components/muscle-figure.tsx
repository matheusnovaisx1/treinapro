import { cn } from '@/lib/utils';

// Corpo simplificado com o grupo muscular aceso. Serve de imagem para exercícios
// sem vídeo: dá para saber o que o exercício trabalha antes de ler o nome.
type Group = 'peito' | 'costas' | 'ombro' | 'biceps' | 'triceps' | 'perna' | 'gluteo' | 'core' | 'cardio';

const GROUPS: Record<string, Group> = {
  Peito: 'peito',
  Costas: 'costas',
  Ombro: 'ombro',
  Bíceps: 'biceps',
  Tríceps: 'triceps',
  Perna: 'perna',
  Glúteo: 'gluteo',
  Core: 'core',
  Cardio: 'cardio',
};

export function MuscleFigure({ category, className }: { category?: string | null; className?: string }) {
  const group = category ? GROUPS[category] : undefined;
  const lit = (...groups: Group[]) =>
    group && (group === 'cardio' || groups.includes(group)) ? 'fill-accent' : 'fill-muted-foreground/35';

  return (
    <svg viewBox="0 0 48 64" className={cn('h-10 w-auto', className)} aria-hidden>
      <circle cx="24" cy="7" r="5" className={lit()} />
      {/* ombros */}
      <circle cx="13.5" cy="18" r="4" className={lit('ombro')} />
      <circle cx="34.5" cy="18" r="4" className={lit('ombro')} />
      {/* peito ou costas */}
      {group === 'costas' ? (
        <path d="M18.5 14.5h11l1.5 5-3.5 9.5h-7L17 19.5z" className="fill-accent" />
      ) : (
        <>
          <rect x="17.5" y="14.5" width="6" height="8" rx="2.5" className={lit('peito')} />
          <rect x="24.5" y="14.5" width="6" height="8" rx="2.5" className={lit('peito')} />
        </>
      )}
      {/* abdômen */}
      {group !== 'costas' && <rect x="19" y="23.5" width="10" height="9" rx="2.5" className={lit('core')} />}
      {/* braços */}
      <rect x="10" y="22.5" width="5" height="9" rx="2.5" className={lit('biceps', 'triceps')} />
      <rect x="33" y="22.5" width="5" height="9" rx="2.5" className={lit('biceps', 'triceps')} />
      <rect x="9" y="32.5" width="4.5" height="9" rx="2.25" className={lit()} />
      <rect x="34.5" y="32.5" width="4.5" height="9" rx="2.25" className={lit()} />
      {/* quadril */}
      <rect x="17.5" y="33.5" width="13" height="6" rx="3" className={lit('gluteo')} />
      {/* pernas */}
      <rect x="17" y="40.5" width="6.5" height="12" rx="3" className={lit('perna')} />
      <rect x="24.5" y="40.5" width="6.5" height="12" rx="3" className={lit('perna')} />
      <rect x="17.7" y="53.5" width="5" height="9.5" rx="2.5" className={lit('perna')} />
      <rect x="25.3" y="53.5" width="5" height="9.5" rx="2.5" className={lit('perna')} />
    </svg>
  );
}
