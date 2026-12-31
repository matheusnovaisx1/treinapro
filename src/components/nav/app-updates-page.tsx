import { PageHeader } from '@/components/nav/page-header';
import { APP_UPDATES } from '@/lib/app-updates';

export function AppUpdatesPage({ profileHref }: { profileHref: string }) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Últimas atualizações"
        text="Veja as melhorias mais recentes do TreinaPro."
        back={{ href: profileHref, label: 'Perfil' }}
      />
      <ol className="divide-y overflow-hidden rounded-3xl bg-card px-4">
        {APP_UPDATES.map(({ title, text }) => (
          <li key={title} className="py-4">
            <h2 className="font-bold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
