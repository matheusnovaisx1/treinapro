import {
  BookOpen,
  CalendarDays,
  Crown,
  Dumbbell,
  House,
  Menu,
  MessageSquare,
  Swords,
  Trophy,
  UserRound,
  Users,
  UserSearch,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/** Tipo de conta que navega: aluno com personal, quem treina sozinho e o personal. */
export type Who = 'aluno' | 'solo' | 'personal';

export type NavTab = { href: string; label: string; only?: Who };

/** Uma área do app. `paths` são as telas que pertencem a ela; `tabs`, os títulos no topo dessas telas. */
export type NavArea = { label: string; icon: LucideIcon; paths: string[]; tabs?: NavTab[] };

const TREINOS: NavTab[] = [
  { href: '/aluno/treinos', label: 'Treinos' },
  { href: '/aluno/evolucao', label: 'Evolução' },
  { href: '/aluno/historico', label: 'Histórico' },
];
const RANK: NavTab[] = [
  { href: '/aluno/rank', label: 'Rank' },
  { href: '/aluno/amigos', label: 'Amigos' },
  { href: '/aluno/grupos', label: 'Grupos' },
  { href: '/aluno/desafios', label: 'Desafios', only: 'aluno' },
];
const ALUNOS: NavTab[] = [
  { href: '/personal/alunos', label: 'Alunos' },
  { href: '/personal/novos-alunos', label: 'Pedidos' },
];
const BIBLIOTECA: NavTab[] = [
  { href: '/personal/templates', label: 'Modelos' },
  { href: '/personal/exercicios', label: 'Exercícios' },
  { href: '/personal/anamneses', label: 'Anamneses' },
];
const DISPUTA: NavTab[] = [
  { href: '/personal/desafios', label: 'Desafios' },
  { href: '/personal/rank', label: 'Rank' },
];

const forStudent = (personal: NavArea, conta: NavArea[]) => ({
  main: [
    { label: 'Início', icon: House, paths: ['/aluno/dashboard'] },
    { label: 'Treinos', icon: Dumbbell, paths: [...TREINOS.map((t) => t.href), '/aluno/rotina'], tabs: TREINOS },
    { label: 'Rank', icon: Trophy, paths: RANK.map((t) => t.href), tabs: RANK },
    personal,
  ],
  more: conta,
});

const CONTA_ALUNO: NavArea[] = [
  { label: 'Planos', icon: Crown, paths: ['/aluno/planos'] },
  { label: 'Minha conta', icon: UserRound, paths: ['/aluno/conta'] },
];

/**
 * O menu de cada tipo de conta. `main` fica na barra de baixo do celular, junto de
 * "Mais", então vai até 4. `more` aparece no menu do computador e dentro de "Mais".
 * Tela nova entra em `paths` de uma área; só vira área se não couber em nenhuma.
 */
export const NAV: Record<Who, { main: NavArea[]; more: NavArea[] }> = {
  aluno: forStudent(
    {
      label: 'Personal',
      icon: MessageSquare,
      paths: ['/aluno/personal', '/aluno/chat', '/aluno/agenda', '/aluno/mensalidade', '/aluno/avaliacoes', '/aluno/anamnese'],
    },
    CONTA_ALUNO
  ),
  solo: forStudent({ label: 'Personal', icon: UserSearch, paths: ['/aluno/personais'] }, CONTA_ALUNO),
  personal: {
    main: [
      { label: 'Início', icon: House, paths: ['/personal/dashboard'] },
      { label: 'Alunos', icon: Users, paths: ALUNOS.map((t) => t.href), tabs: ALUNOS },
      { label: 'Agenda', icon: CalendarDays, paths: ['/personal/agenda'] },
      { label: 'Chat', icon: MessageSquare, paths: ['/personal/chat'] },
    ],
    more: [
      { label: 'Mensalidades', icon: Wallet, paths: ['/personal/mensalidades'] },
      { label: 'Biblioteca', icon: BookOpen, paths: BIBLIOTECA.map((t) => t.href), tabs: BIBLIOTECA },
      { label: 'Desafios e rank', icon: Swords, paths: DISPUTA.map((t) => t.href), tabs: DISPUTA },
      { label: 'Planos', icon: Crown, paths: ['/personal/configuracoes/plano'] },
      { label: 'Minha conta', icon: UserRound, paths: ['/personal/configuracoes'] },
    ],
  },
};

export const MORE_TAB = { label: 'Mais', icon: Menu };
export const moreHref = (who: Who) => (who === 'personal' ? '/personal/mais' : '/aluno/mais');

const inside = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** A área da tela aberta. Vale o caminho mais específico: /configuracoes/plano é Planos, não Minha conta. */
export function areaOf(who: Who, pathname: string): NavArea | undefined {
  let best: { area: NavArea; length: number } | undefined;
  for (const area of [...NAV[who].main, ...NAV[who].more]) {
    for (const path of area.paths) {
      if (inside(pathname, path) && path.length > (best?.length ?? 0)) best = { area, length: path.length };
    }
  }
  return best?.area;
}

/** Os títulos do topo para quem está vendo: cada tipo de conta pode ter um a menos. */
export function tabsOf(who: Who, pathname: string): NavTab[] {
  return areaOf(who, pathname)?.tabs?.filter((t) => !t.only || t.only === who) ?? [];
}

export const isTabActive = (tab: NavTab, pathname: string) => inside(pathname, tab.href);
