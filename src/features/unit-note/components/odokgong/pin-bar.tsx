'use client';

import Link from 'next/link';

import type { UnitNoteNode } from '@/entities/unit-note';
import { useTodayReceivedQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { PRIVATE } from '@/shared/constants';
import { ChevronRight, Pin } from 'lucide-react';

/**
 * 핀 띠(시안 notes.html:156 .pinbar → note.view). 고칠 핀이 남은 단원이 있으면
 * 가장 많이 남은 단원 하나를 '선생님 사진 + 노트 제목 + 핀 N 알약' 으로 보이고 그 노트 보기로 보낸다.
 * 선생님 사진은 N11 받은 것(PIN_NOTE)의 마지막 핀 작성자 사진을 쓰고, 없으면 핀 아이콘 원을 그린다.
 */
export const PinBar = ({ nodes }: { nodes: UnitNoteNode[] }) => {
  const received = useTodayReceivedQuery();
  const avatarUrl =
    received.data?.find((item) => item.kind === 'PIN_NOTE')?.from?.avatarUrl ??
    null;
  const top = nodes
    .filter((node) => node.openPins > 0)
    .sort((a, b) => b.openPins - a.openPins)[0];
  if (!top) return null;
  return (
    <Link
      href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(top.nodeId)}
      data-testid="notes-pin-bar"
      aria-label={`${top.displayName} 노트 · 핀 ${top.openPins}개 받았어요`}
      className="rounded-odok-panel bg-gray-12 flex min-h-13 items-center gap-2.5 px-3 py-2 text-white"
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- 서명된 외부 주소라 next/image 최적화 대상이 아니다
        <img
          src={avatarUrl}
          alt=""
          className="size-8 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15"
        >
          <Pin size={16} />
        </span>
      )}
      <span className="font-body2-heading flex-1">{top.displayName}</span>
      <span
        className="bg-orange-9 rounded-pill px-2 py-0.5 text-xs font-extrabold text-white"
        data-testid="notes-pin-count"
      >
        핀 {top.openPins}
      </span>
      <ChevronRight
        size={18}
        aria-hidden="true"
      />
    </Link>
  );
};
