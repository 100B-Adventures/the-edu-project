import {
  BookOpen,
  BookOpenCheck,
  ChartNoAxesCombined,
  ClipboardCheck,
  GraduationCap,
  House,
  type LucideIcon,
  LogIn,
  MessagesSquare,
  NotebookPen,
  School,
  Sparkles,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';

import type { NavIconName } from '../model/nav-config';

const ICONS: Record<NavIconName, LucideIcon> = {
  learn: GraduationCap,
  room: School,
  notes: NotebookPen,
  review: BookOpenCheck,
  growth: ChartNoAxesCombined,
  program: Sparkles,
  students: Users,
  lesson: NotebookPen,
  best: Trophy,
  community: MessagesSquare,
  my: UserRound,
  more: Sparkles,
  home: House,
  ebook: BookOpen,
  level: ClipboardCheck,
  login: LogIn,
};

export const NavIcon = ({
  name,
  className,
}: {
  name: NavIconName;
  className?: string;
}) => {
  const Icon = ICONS[name];
  return (
    <Icon
      aria-hidden
      className={className}
    />
  );
};
