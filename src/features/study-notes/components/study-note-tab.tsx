'use client';

import Link from 'next/link';

import { Role } from '@/entities/member';
import { cn } from '@/shared/lib/utils';

type Props = {
  studyRoomId: number;
  mode: Role | undefined;
  path: string;
};

const TABS_CONFIG = [
  { value: 'note', label: '수업노트', href: 'note', role: 'all' },
  { value: 'member', label: '멤버', href: 'member', role: 'all' },
  { value: 'manage', label: '학습 관리', href: 'manage', role: 'ROLE_TEACHER' },
];

const baseCls =
  'relative flex h-13.75 min-w-27.5 md:min-w-37.5 items-center justify-center gap-2 rounded-t-card border px-5 text-lg transition-colors';

export const StudyNoteTab = ({ studyRoomId, mode, path }: Props) => {
  return (
    <ul className="flex max-w-full gap-2 overflow-x-auto pb-px">
      {TABS_CONFIG.map((tab) => {
        if (tab.role === 'ROLE_TEACHER' && mode !== 'ROLE_TEACHER') {
          return null;
        }

        const isActive = path === tab.href;
        const href = `/study-rooms/${studyRoomId}/${tab.href}`;

        return (
          <li key={tab.value}>
            <Link
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                baseCls,
                isActive
                  ? 'text-key-color-primary border-zinc-200 border-b-transparent bg-white font-semibold'
                  : 'text-text-sub2 border-zinc-200 bg-transparent hover:bg-zinc-50'
              )}
            >
              {tab.label}
              {isActive && <span className="sr-only">{tab.label}</span>}
              {isActive && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-white"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
