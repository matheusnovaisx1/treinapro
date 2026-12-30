import Link from 'next/link';
import { cn } from '@/lib/utils';

const links = [
  { href: '/termos', label: 'Termos de Uso' },
  { href: '/privacidade', label: 'Privacidade' },
  { href: '/cancelamento', label: 'Cancelamento' },
];

/** O app instalado não passa pelo rodapé do site, então os textos também ficam aqui dentro. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Textos legais" className={cn('flex flex-wrap gap-x-4 text-sm text-muted-foreground', className)}>
      {links.map(({ href, label }) => (
        <Link key={href} href={href} className="py-2 hover:underline">
          {label}
        </Link>
      ))}
    </nav>
  );
}
