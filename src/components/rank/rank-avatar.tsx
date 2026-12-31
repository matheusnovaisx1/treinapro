import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { photoUrl } from '@/lib/photo';
import { cn } from '@/lib/utils';

/** Foto de quem quis mostrar, ou a inicial do apelido. */
export function RankAvatar({ name, photo, className }: { name: string; photo?: string | null; className?: string }) {
  return (
    <Avatar className={cn('font-display font-extrabold', className)} aria-hidden>
      {photo && <AvatarImage src={photoUrl(photo)} alt="" />}
      <AvatarFallback className="bg-transparent text-[length:inherit] font-extrabold text-inherit">
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
