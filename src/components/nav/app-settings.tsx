import { ChevronDown, Download, History } from 'lucide-react';
import { LogoutButton } from '@/components/nav/logout-button';
import { SoundToggle } from '@/components/sound-toggle';
import { ThemeToggle } from '@/components/theme-toggle';

const row =
  'flex min-h-14 w-full items-center gap-3.5 px-4 text-left font-bold hover:bg-foreground/5 [&_svg]:h-10 [&_svg]:w-10 [&_svg]:rounded-[0.875rem] [&_svg]:bg-foreground/[0.07] [&_svg]:p-2.5';

// Adicione as novidades no início, na ordem de lançamento.
const updates = [
  ['Perfil na barra de navegação', 'Toque na foto para abrir seu perfil. Alunos também podem consultar pontos e medalhas.'],
  ['Histórico de medalhas', 'Em Minha conta, veja as medalhas conquistadas em cada mês e acompanhe seu progresso.'],
  ['Mais administradores nos grupos', 'Quem administra um grupo pode promover outros participantes.'],
  ['Amigos por pontuação', 'A lista de amigos mostra primeiro quem tem mais pontos no mês.'],
  ['Edição pelo nome do grupo', 'Administradores podem tocar no nome do grupo para editar as configurações.'],
];

/** Fim da tela Perfil: ajustes deste aparelho e a saída. */
export function AppSettings({ sound = false }: { sound?: boolean }) {
  return (
    <section aria-label="Aplicativo">
      <h2 className="mb-2 px-1 font-display text-lg font-bold">Aplicativo</h2>
      <div className="overflow-hidden rounded-3xl bg-card py-1">
        {/* Link comum, e não <Link>: o Android só oferece a instalação quando a página carrega inteira. */}
        <a href="/baixar" className={`${row} tp-browser-only`}>
          <Download /> Baixar o app
        </a>
        <details className="group">
          <summary className={`${row} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
            <History aria-hidden /> Últimas atualizações
            <span className="ml-auto transition-transform group-open:rotate-180"><ChevronDown aria-hidden /></span>
          </summary>
          <ol className="mx-4 divide-y border-t">
            {updates.slice(0, 5).map(([title, text]) => (
              <li key={title} className="py-3">
                <h3 className="font-bold">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </details>
        {sound && <SoundToggle className={row} />}
        <ThemeToggle className={row} />
        <LogoutButton className={row} />
      </div>
    </section>
  );
}
