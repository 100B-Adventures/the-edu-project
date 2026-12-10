'use client';

import Link from 'next/link';

import type { UnitNoteNode } from '@/entities/unit-note';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import type { ProgramDay } from '@/features/mvp-h-slice3/model/types';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { useQuery } from '@tanstack/react-query';

const LINK =
  'border-line-line1 flex min-h-11 flex-wrap items-center gap-2 rounded-odok-paper border px-3 py-1.5';

/** "2026-12-02" → "12/2". 값이 없으면 빈 문자열. */
const dueLabel = (date: string | null) => {
  const [, month, day] = date?.split('-') ?? [];
  return month && day ? `${Number(month)}/${Number(day)}` : '';
};

/**
 * 58일 프로그램 과제 띠(시안 notes.html:128-132 .ptask). 58일 학생에게만 보이고 안에 링크 둘:
 * ① 오늘(없으면 다음) 과제 '제목 · 개념노트 / N일차 · M/D 까지 · 아직 / 쓰기' → 그 단원 쓰기,
 * ② 이미 낸 마지막 개념노트 '제목 · 개념노트 / N일차 · 냈어요 · 선생님 핀 N' → 그 노트 보기.
 * 58일 학생이 아니면(응답 오류·빈 목록·단원 없음) 띠를 그리지 않는다.
 */
export const ProgramTaskStrip = ({
  nodes,
  today,
}: {
  nodes: UnitNoteNode[];
  /** "YYYY-MM-DD" (시험에서 고정하려고 주입) */
  today: string;
}) => {
  const days = useQuery({
    queryKey: ['unit-note', 'program-days'],
    queryFn: () => slice3Repository.programDays(),
    retry: false,
    staleTime: 60_000,
  });
  const list = days.data ?? [];
  // 개념노트 단원(conceptNodeId)이 없는 날은 이 띠에 올릴 쓰기 대상이 없다. 낸 날(done·submitted)은 빼고 오늘 것을 먼저 본다.
  const handedIn = (item: ProgramDay) => item.done || item.submitted;
  const pending =
    list.find(
      (item) => item.date === today && !handedIn(item) && item.conceptNodeId
    ) ?? list.find((item) => !handedIn(item) && item.conceptNodeId);
  const submitted = [...list]
    .filter((item) => handedIn(item) && item.conceptNodeId)
    .sort((a, b) => b.dayNo - a.dayNo)[0];
  const pendingNodeId = pending?.conceptNodeId ?? null;
  const submittedNodeId = submitted?.conceptNodeId ?? null;
  if (pendingNodeId === null && submittedNodeId === null) return null;

  const pendingNode = nodes.find((item) => item.nodeId === pendingNodeId);
  const writeHref =
    pendingNodeId === null
      ? ''
      : pendingNode?.coverPage
        ? PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(
            pendingNodeId,
            pendingNode.coverPage.pageId
          )
        : PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(pendingNodeId);
  const submittedNode = nodes.find((item) => item.nodeId === submittedNodeId);
  const due = dueLabel(pending?.date ?? null);
  return (
    <div
      className="border-line-line1 border-l-gray-12 rounded-odok-strip mb-4 flex flex-wrap items-center gap-2.5 border border-l-4 bg-white px-3.5 py-2.5"
      data-testid="notes-program-strip"
    >
      <span className="bg-gray-12 rounded-odok-paper px-2 py-0.75 text-xs font-black text-white">
        58일 프로그램 과제
      </span>
      {pending && pendingNodeId !== null && (
        <Link
          href={writeHref}
          className={LINK}
        >
          <b className="text-text-main text-odok-row-title font-extrabold">
            {pending.title} · 개념노트
          </b>
          <small className="text-gray-9 text-xs font-bold">
            {pending.dayNo}일차{due && ` · ${due} 까지`} · 아직
          </small>
          <span className="text-odok-acc text-sm font-extrabold">쓰기</span>
        </Link>
      )}
      {submitted && submittedNodeId !== null && (
        <Link
          href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(submittedNodeId)}
          className={cn(LINK, 'bg-gray-1')}
        >
          <b className="text-text-main text-odok-row-title font-extrabold">
            {submitted.title} · 개념노트
          </b>
          <small className="text-gray-9 text-xs font-bold">
            {submitted.dayNo}일차 · 냈어요
            {submittedNode && submittedNode.openPins > 0
              ? ` · 선생님 핀 ${submittedNode.openPins}`
              : ''}
          </small>
        </Link>
      )}
    </div>
  );
};
