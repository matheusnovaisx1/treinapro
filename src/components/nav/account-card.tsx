import Link from 'next/link';
import { ChevronRight, Users } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initials } from '@/lib/utils';

/** Quem está usando o app, no topo da tela Perfil. */
export function AccountCard({ href, name, avatar, text, friendsCount }: { href: string; name: string; avatar: string | null; text: string; friendsCount?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-card p-4">
      <Link href={href} aria-label={`Abrir perfil de ${name}`} className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-accent">
        <Avatar className="h-16 w-16">
          <AvatarImage src={avatar ?? undefined} alt="" className="object-cover" />
          <AvatarFallback className="bg-accent text-xl text-accent-foreground">{initials(name)}</AvatarFallback>
        </Avatar>
      </Link>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <Link href={href} className="min-w-0 flex-1 truncate font-display text-xl font-extrabold leading-tight">{name}</Link>
          {friendsCount !== undefined && (
            <Link
              href="/aluno/amigos"
              aria-label={`Ver ${friendsCount} ${friendsCount === 1 ? 'amigo' : 'amigos'}`}
              className="tp-tap inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-muted px-2 text-xs font-bold hover:bg-secondary"
            >
              <span className="tabular-nums">{friendsCount}</span>
              <Users className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </span>
        <Link href={href} className="block truncate text-sm text-muted-foreground">{text}</Link>
      </span>
      <Link href={href} aria-label={`Abrir conta de ${name}`} className="rounded-full focus-visible:ring-2 focus-visible:ring-accent">
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/60" aria-hidden />
      </Link>
    </div>
  );
}
