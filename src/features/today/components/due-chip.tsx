'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '@/shared/lib';

type DueChipProps = {
  /** ISO 시각(서버 N12 dueAt). 없거나 이미 지났으면 칸을 그리지 않는다. */
  dueAt: string | null | undefined;
  /** LESSON 이면 "수업까지", 아니면 "마감"(시안 today.html #due). */
  dueKind: string | null | undefined;
};

const pad = (n: number) => String(n).padStart(2, '0');

export const formatRemaining = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
};

/** 시안 _shell.js odkDue: 하루 이상 남으면 "D-1 05:30", 그보다 적으면 "시:분:초". */
export const formatDue = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days >= 1) return `D-${days} ${pad(hours % 24)}:${pad(minutes % 60)}`;
  return formatRemaining(ms);
};

/** 시안 .due.near(6시간 미만)·.hot(1시간 미만)·.late(지남). */
export const dueTone = (ms: number): 'late' | 'hot' | 'near' | 'calm' =>
  ms <= 0 ? 'late' : ms < 3600e3 ? 'hot' : ms < 6 * 3600e3 ? 'near' : 'calm';

/** 목록 머리 오른쪽 마감 칩. 1초마다 남은 시간을 갱신한다(FDD TD5). */
export const DueChip = ({ dueAt, dueKind }: DueChipProps) => {
  const target = dueAt ? Date.parse(dueAt) : NaN;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  // 처음부터 지난 값은 그리지 않는다. 화면을 보는 동안 0 이 되면 "마감"으로 바뀐다(FDD TD5).
  const seenLive = useRef(false);
  if (!Number.isNaN(target) && now !== null && target > now) {
    seenLive.current = true;
  }
  if (Number.isNaN(target) || now === null) return null;
  if (target <= now && !seenLive.current) return null;
  const left = target - now;
  const tone = dueTone(left);
  return (
    <span
      data-testid="due-chip"
      data-tone={tone}
      className={cn(
        // 시안 .due: 높이 32px 알약, 상태마다 바탕·테두리가 바뀌고 1시간 안(hot)이면 고리가 숨 쉰다.
        'rounded-pill font-label-heading ml-auto inline-flex h-8 shrink-0 items-center gap-1 border px-3 whitespace-nowrap tabular-nums',
        tone === 'calm' && 'border-gray-3 bg-gray-1 text-gray-10',
        tone === 'near' && 'border-orange-3 bg-orange-1 text-orange-11',
        tone === 'hot' &&
          'border-orange-9 bg-orange-1 text-orange-11 animate-due-pulse',
        tone === 'late' && 'border-system-warning bg-gray-1 text-system-warning'
      )}
    >
      {tone === 'late' ? (
        '마감'
      ) : (
        <>
          {dueKind === 'LESSON' ? '수업까지' : '마감'} <b>{formatDue(left)}</b>
        </>
      )}
    </span>
  );
};
