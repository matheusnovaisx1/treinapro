import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initials } from '@/lib/utils';

/** Quem está usando o app, no topo da tela Perfil. */
export function AccountCard({ href, name, avatar, text }: { href: string; name: string; avatar: string | null; text: string }) {
  return (
    <Link href={href} className="tp-tap flex items-center gap-4 rounded-3xl bg-card p-4 hover:bg-secondary">
      <Avatar className="h-16 w-16">
        <AvatarImage src={avatar ?? undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-accent text-xl text-accent-foreground">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-xl font-extrabold leading-tight">{name}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground/60" aria-hidden />
    </Link>
  );
}
