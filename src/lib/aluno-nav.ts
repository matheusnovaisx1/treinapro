import {
  Award,
  CalendarDays,
  Camera,
  ClipboardList,
  Crown,
  Dumbbell,
  House,
  MessageSquare,
  Repeat,
  Swords,
  Trophy,
  UserRound,
  Users,
  UserSearch,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export type AlunoNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  // Quem vê o item. Sem valor, todos veem.
  only?: 'comPersonal' | 'semPersonal';
};

// Barra de baixo do celular: até cinco atalhos e o botão Mais.
export const MAIN_NAV: AlunoNavItem[] = [
  { href: '/aluno/dashboard', label: 'Início', icon: House },
  { href: '/aluno/amigos', label: 'Amigos', icon: Users },
  { href: '/aluno/treinos', label: 'Treinos', icon: Dumbbell },
  { href: '/aluno/rank', label: 'Rank', icon: Trophy },
  { href: '/aluno/chat', label: 'Chat', icon: MessageSquare, only: 'comPersonal' },
];

// Ficam dentro de "Mais" no celular e no fim do menu lateral no computador.
export const MORE_NAV: AlunoNavItem[] = [
  { href: '/aluno/agenda', label: 'Agenda de aulas', icon: CalendarDays, only: 'comPersonal' },
  { href: '/aluno/evolucao', label: 'Minha evolução', icon: Award },
  { href: '/aluno/grupos', label: 'Grupos', icon: UsersRound },
  { href: '/aluno/desafios', label: 'Desafios', icon: Swords, only: 'comPersonal' },
  { href: '/aluno/avaliacoes', label: 'Avaliações', icon: Camera, only: 'comPersonal' },
  { href: '/aluno/anamnese', label: 'Anamnese', icon: ClipboardList, only: 'comPersonal' },
  { href: '/aluno/mensalidade', label: 'Mensalidade', icon: Wallet, only: 'comPersonal' },
  { href: '/aluno/personais', label: 'Encontrar personal', icon: UserSearch, only: 'semPersonal' },
  { href: '/aluno/rotina', label: 'Trocar de treino', icon: Repeat, only: 'semPersonal' },
  { href: '/aluno/planos', label: 'Planos', icon: Crown },
  { href: '/aluno/conta', label: 'Minha conta', icon: UserRound },
];

export function visibleTo(items: AlunoNavItem[], solo: boolean) {
  return items.filter((i) => !i.only || i.only === (solo ? 'semPersonal' : 'comPersonal'));
}
