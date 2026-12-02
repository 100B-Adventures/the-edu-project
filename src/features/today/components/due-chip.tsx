'use client';

import { useEffect, useState } from 'react';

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

/** 목록 머리 오른쪽 마감 칩. 1초마다 남은 시간을 갱신한다(FDD TD5). */
export const DueChip = ({ dueAt, dueKind }: DueChipProps) => {
  const target = dueAt ? Date.parse(dueAt) : NaN;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (Number.isNaN(target) || now === null || target <= now) return null;
  return (
    <span
      data-testid="due-chip"
      className="rounded-pill bg-gray-2 px-3 py-1 font-label-heading text-text-main ml-auto shrink-0 whitespace-nowrap tabular-nums"
    >
      {dueKind === 'LESSON' ? '수업까지' : '마감'}{' '}
      <b>{formatRemaining(target - now)}</b>
    </span>
  );
};
