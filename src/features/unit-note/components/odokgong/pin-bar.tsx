'use client';

import Link from 'next/link';

import type { UnitNoteNode } from '@/entities/unit-note';
import { PRIVATE } from '@/shared/constants';
import { ChevronRight, Pin } from 'lucide-react';

/**
 * 핀 띠(시안 notes.html:156 .pinbar → note.view). 고칠 핀이 남은 단원이 있으면
 * 가장 많이 남은 단원 하나를 '노트 제목 · 핀 N' 으로 보이고 그 노트 보기로 보낸다.
 */
export const PinBar = ({ nodes }: { nodes: UnitNoteNode[] }) => {
  const top = nodes
    .filter((node) => node.openPins > 0)
    .sort((a, b) => b.openPins - a.openPins)[0];
  if (!top) return null;
  return (
    <Link
      href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(top.nodeId)}
      data-testid="notes-pin-bar"
      aria-label={`${top.displayName} 노트 · 핀 ${top.openPins}개 받았어요`}
      className="rounded-card bg-gray-12 gap-inline-gap p-card-pad flex min-h-11 items-center text-white"
    >
      <Pin
        size={18}
        aria-hidden="true"
      />
      <span className="font-body2-normal flex-1">
        {top.displayName} · 핀 {top.openPins}
      </span>
      <ChevronRight
        size={18}
        aria-hidden="true"
      />
    </Link>
  );
};
